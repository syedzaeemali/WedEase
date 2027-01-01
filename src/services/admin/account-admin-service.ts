import type { Identity, User } from "../../domain/auth.ts";
import { openStatuses } from "../../domain/booking.ts";
import { move } from "../../domain/lifecycle.ts";
import { vendorLifecycle, type VendorProfile, type VendorStatus } from "../../domain/vendor.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, requiredText, validEmail, ValidationError } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { Needs } from "../system/runtime.ts";

/** `status` is the same word for every role, although vendors keep theirs on the vendor profile. */
export type Account = User & { status: string; canSignIn: boolean };
type AccountNeeds = Needs<"users" | "credentials" | "vendors" | "services" | "packages" | "bookings" | "weddings" | "tables" | "events" | "guests" | "tasks" | "budgets" | "expenses" | "notes">;

const weddingCollections = ["events", "tables", "guests", "tasks", "budgets", "expenses", "notes"] as const;

/** Accounts of every role, and the vendor approval workflow. */
export class AccountAdminService {
  private readonly admin: Identity;
  private readonly deps: AccountNeeds;

  constructor(admin: Identity, deps: AccountNeeds) {
    requireRole(admin, "admin");
    this.admin = admin;
    this.deps = deps;
  }

  async listAccounts(): Promise<Account[]> {
    const [users, vendors] = await Promise.all([this.deps.users.list(), this.deps.vendors.list()]);
    return users.map((user) => {
      const status = user.role === "vendor" ? vendors.find((vendor) => vendor.id === user.vendorId)?.status ?? "rejected" : user.active ? "active" : "suspended";
      return { ...user, status, canSignIn: status === "active" || status === "approved" };
    });
  }

  async listVendors(): Promise<VendorProfile[]> {
    return this.deps.vendors.list();
  }

  /** Suspending a vendor changes the one vendor status, so the listing and the sign-in always agree. */
  async setVendorStatus(vendorId: string, status: VendorStatus, reasonText = ""): Promise<void> {
    const vendor = await this.deps.vendors.getById(vendorId);
    if (!vendor) throw new NotFoundError("vendor");
    const next = move(vendorLifecycle, "vendor", vendor.status, status);
    const reason = limitedText(reasonText, "Reason", 300);
    if ((next === "rejected" || next === "suspended") && !reason) throw new ValidationError("Give the vendor a reason.");
    const updated = { ...vendor, status: next, statusReason: reason || null };
    await this.deps.vendors.save(updated);
    await this.deps.bus.publish({ type: "vendor.statusChanged", vendor: updated });
    await this.log(`Vendor ${next}`, vendor.businessName);
  }

  async setActive(userId: string, active: boolean): Promise<void> {
    const user = await this.find(userId);
    if (user.role === "vendor") throw new ConflictError("Suspend or approve a vendor on the Vendors page.");
    await this.deps.users.save({ ...user, active });
    await this.log(active ? "Account restored" : "Account suspended", user.name);
  }

  async update(userId: string, input: { name: string; email: string }): Promise<void> {
    const user = await this.find(userId, true);
    const email = validEmail(input.email);
    if ((await this.deps.users.list()).some((other) => other.id !== userId && other.email.toLowerCase() === email.toLowerCase())) throw new ConflictError("Another account already uses that email.");
    await this.deps.users.save({ ...user, name: requiredText(input.name, "Name", 120), email });
    await this.log("Account updated", user.name);
  }

  /** Finished bookings keep their name snapshots, so history survives the account. */
  async remove(userId: string): Promise<void> {
    const user = await this.find(userId);
    const bookings = await this.deps.bookings.list();
    if (bookings.some((booking) => openStatuses.includes(booking.status) && (booking.coupleId === userId || (user.vendorId !== null && booking.vendorId === user.vendorId)))) {
      throw new ConflictError(`${user.name} has open bookings. Suspend the account, or wait until they are closed.`);
    }
    if (user.vendorId) {
      for (const item of (await this.deps.packages.list()).filter((row) => row.vendorId === user.vendorId)) await this.deps.packages.delete(item.id);
      for (const item of (await this.deps.services.list()).filter((row) => row.vendorId === user.vendorId)) await this.deps.services.delete(item.id);
      await this.deps.vendors.delete(user.vendorId);
    }
    for (const wedding of await this.deps.weddings.list()) {
      if (wedding.plannerId === userId || wedding.requestedPlannerId === userId) {
        await this.deps.weddings.save({
          ...wedding, plannerId: wedding.plannerId === userId ? null : wedding.plannerId,
          requestedPlannerId: wedding.requestedPlannerId === userId ? null : wedding.requestedPlannerId,
        });
      }
      if (wedding.coupleId !== userId) continue;
      for (const key of weddingCollections) {
        for (const record of await this.deps[key].list()) if (record.weddingId === wedding.id) await this.deps[key].delete(record.id);
      }
      await this.deps.weddings.delete(wedding.id);
    }
    await this.deps.credentials.delete(userId);
    await this.deps.users.delete(userId);
    await this.log("Account removed", user.name);
  }

  private async find(userId: string, allowSelf = false): Promise<User> {
    // The signed-in admin always stays active, so at least one admin can always sign in.
    if (userId === this.admin.id && !allowSelf) throw new ConflictError("You cannot suspend or remove your own account.");
    const user = await this.deps.users.getById(userId);
    if (!user) throw new NotFoundError("account");
    return user;
  }

  private log(action: string, targetName: string): Promise<void> {
    return this.deps.bus.publish({ type: "admin.acted", actorName: this.admin.name, action, targetName });
  }
}

import { toIdentity, type Identity, type User } from "../../domain/auth.ts";
import type { VendorStatus } from "../../domain/vendor.ts";
import { AccessDeniedError, ConflictError } from "../../lib/errors.ts";
import { requiredText, validEmail, ValidationError } from "../../lib/validation.ts";
import type { Repositories } from "../../repositories/ports.ts";
import type { SessionRepository } from "../../repositories/auth/session-repository.ts";
import type { PasswordHasher } from "./password-hasher.ts";

const vendorMessages: Record<Exclude<VendorStatus, "approved">, string> = {
  registered: "Your registration is waiting for an admin to review it.",
  "under review": "An admin is reviewing your registration. You can sign in once it is approved.",
  rejected: "Your registration was not approved.",
  suspended: "Your vendor account is suspended. Contact an administrator.",
};

type Dependencies = Pick<Repositories, "users" | "credentials" | "vendors"> & { session: SessionRepository; passwords: PasswordHasher };

export class AuthService {
  private readonly deps: Dependencies;

  constructor(deps: Dependencies) {
    this.deps = deps;
  }

  async signIn(email: string, password: string): Promise<Identity> {
    const normalized = email.trim().toLowerCase();
    const user = (await this.deps.users.list()).find((candidate) => candidate.email.toLowerCase() === normalized);
    const credential = user ? await this.deps.credentials.getById(user.id) : null;
    // One message for both cases, so the form does not reveal which emails exist.
    if (!user || !credential || !(await this.deps.passwords.verify(password, credential))) {
      throw new ValidationError("Email or password is incorrect.");
    }
    const reason = await this.blockedReason(user);
    if (reason) throw new AccessDeniedError(reason);
    this.deps.session.setUserId(user.id);
    return toIdentity(user);
  }

  /** Re-reads the account every time, so a suspended account loses access at once. */
  async getCurrentIdentity(): Promise<Identity | null> {
    const userId = this.deps.session.getUserId();
    const user = userId ? await this.deps.users.getById(userId) : null;
    if (user && !(await this.blockedReason(user))) return toIdentity(user);
    if (userId) this.deps.session.clear();
    return null;
  }

  signOut(): void {
    this.deps.session.clear();
  }

  async updateAccount(identity: Identity, input: { name: string; email: string }): Promise<void> {
    const user = await this.deps.users.getById(identity.id);
    if (!user) throw new AccessDeniedError();
    const email = validEmail(input.email);
    if ((await this.deps.users.list()).some((other) => other.id !== user.id && other.email.toLowerCase() === email.toLowerCase())) {
      throw new ConflictError("Another account already uses that email.");
    }
    await this.deps.users.save({ ...user, name: requiredText(input.name, "Name", 120), email });
  }

  private async blockedReason(user: User): Promise<string | null> {
    if (user.role !== "vendor") return user.active ? null : "This account has been suspended. Contact an administrator.";
    const vendor = user.vendorId ? await this.deps.vendors.getById(user.vendorId) : null;
    if (!vendor) return "This account is not linked to a vendor profile.";
    if (vendor.status === "approved") return null;
    return vendor.statusReason ? `${vendorMessages[vendor.status]} Reason: ${vendor.statusReason}` : vendorMessages[vendor.status];
  }
}

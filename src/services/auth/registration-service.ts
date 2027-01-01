import type { User } from "../../domain/auth.ts";
import { defaultTerms, type VendorProfile } from "../../domain/vendor.ts";
import { ConflictError } from "../../lib/errors.ts";
import { limitedText, requiredText, validEmail, validPhone, ValidationError } from "../../lib/validation.ts";
import type { Needs } from "../system/runtime.ts";
import type { PasswordHasher } from "./password-hasher.ts";

export type CoupleRegistration = { name: string; email: string; password: string };
export type VendorRegistration = {
  email: string; password: string; businessName: string; ownerName: string; phone: string; category: string; city: string; description: string;
};

/** New couples can sign in at once. New vendors wait for an admin. */
export class RegistrationService {
  private readonly deps: Needs<"users" | "credentials" | "vendors" | "weddings" | "budgets" | "categories">;
  private readonly passwords: PasswordHasher;

  constructor(deps: Needs<"users" | "credentials" | "vendors" | "weddings" | "budgets" | "categories">, passwords: PasswordHasher) {
    this.deps = deps;
    this.passwords = passwords;
  }

  async listCategories(): Promise<string[]> {
    return (await this.deps.categories.list()).filter((category) => category.active).map((category) => category.name);
  }

  async registerCouple(input: CoupleRegistration): Promise<void> {
    const name = requiredText(input.name, "Your names", 120);
    const user: User = { id: `user-${this.deps.createId()}`, name, email: await this.freeEmail(input.email), role: "couple", active: true, vendorId: null };
    await this.saveAccount(user, input.password);
    const weddingId = `wedding-${this.deps.createId()}`;
    await this.deps.weddings.save({
      id: weddingId, coupleId: user.id, plannerId: null, requestedPlannerId: null,
      weddingName: "", coupleNames: name, date: "", venue: "", city: "", requirements: "",
    });
    for (const category of await this.listCategories()) {
      await this.deps.budgets.save({ id: `budget-${this.deps.createId()}`, weddingId, name: category, amount: 0 });
    }
  }

  async registerVendor(input: VendorRegistration): Promise<void> {
    if (!(await this.listCategories()).includes(input.category)) throw new ValidationError("Choose a valid business category.");
    const id = `vendor-${this.deps.createId()}`;
    const email = await this.freeEmail(input.email);
    const vendor: VendorProfile = {
      ...structuredClone(defaultTerms), id, email, image: null, status: "registered", statusReason: null,
      businessName: requiredText(input.businessName, "Business name", 120),
      ownerName: requiredText(input.ownerName, "Owner name", 120),
      phone: validPhone(input.phone),
      category: input.category,
      city: requiredText(input.city, "City", 80),
      description: limitedText(input.description, "Description", 600),
    };
    await this.saveAccount({ id: `user-${this.deps.createId()}`, name: vendor.businessName, email, role: "vendor", active: true, vendorId: id }, input.password);
    await this.deps.vendors.save(vendor);
    await this.deps.bus.publish({ type: "vendor.registered", vendor });
  }

  private async freeEmail(value: string): Promise<string> {
    const email = validEmail(value);
    if ((await this.deps.users.list()).some((user) => user.email.toLowerCase() === email.toLowerCase())) {
      throw new ConflictError("An account with that email already exists.");
    }
    return email;
  }

  private async saveAccount(user: User, password: string): Promise<void> {
    if (password.length < 8) throw new ValidationError("Use a password of at least 8 characters.");
    await this.deps.credentials.save(await this.passwords.create(user.id, password));
    await this.deps.users.save(user);
  }
}

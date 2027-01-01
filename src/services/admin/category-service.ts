import type { Identity } from "../../domain/auth.ts";
import type { Category } from "../../domain/vendor.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { requiredText } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { Needs } from "../system/runtime.ts";

export type CategoryRow = Category & { listings: { serviceId: string; serviceName: string; vendorName: string; hidden: boolean }[] };

/** Service categories and the listings under each one. */
export class CategoryService {
  private readonly admin: Identity;
  private readonly deps: Needs<"categories" | "services" | "vendors">;

  constructor(admin: Identity, deps: Needs<"categories" | "services" | "vendors">) {
    requireRole(admin, "admin");
    this.admin = admin;
    this.deps = deps;
  }

  async list(): Promise<CategoryRow[]> {
    const [categories, services, vendors] = await Promise.all([this.deps.categories.list(), this.deps.services.list(), this.deps.vendors.list()]);
    return categories.map((category) => ({
      ...category,
      listings: services.filter((service) => service.category === category.name)
        .map((service) => ({ serviceId: service.id, serviceName: service.name, vendorName: vendors.find((vendor) => vendor.id === service.vendorId)?.businessName ?? "Removed vendor", hidden: service.hiddenByAdmin })),
    }));
  }

  async add(nameText: string): Promise<void> {
    const name = requiredText(nameText, "Category name", 60);
    if ((await this.deps.categories.list()).some((category) => category.name.toLowerCase() === name.toLowerCase())) throw new ConflictError("That category already exists.");
    await this.deps.categories.save({ id: `category-${this.deps.createId()}`, name, active: true });
    await this.log("Category added", name);
  }

  /** A hidden category keeps its listings but accepts no new ones. */
  async setActive(categoryId: string, active: boolean): Promise<void> {
    const category = await this.find(categoryId);
    await this.deps.categories.save({ ...category, active });
    await this.log(active ? "Category shown" : "Category hidden", category.name);
  }

  /** Takes one listing out of search and booking without touching the vendor's other services. */
  async setListingHidden(serviceId: string, hidden: boolean): Promise<void> {
    const service = await this.deps.services.getById(serviceId);
    if (!service) throw new NotFoundError("listing");
    await this.deps.services.save({ ...service, hiddenByAdmin: hidden });
    await this.log(hidden ? "Listing hidden" : "Listing shown", service.name);
  }

  async delete(categoryId: string): Promise<void> {
    const category = await this.find(categoryId);
    if ((await this.deps.services.list()).some((service) => service.category === category.name)) throw new ConflictError("This category has listings. Hide it instead.");
    await this.deps.categories.delete(categoryId);
    await this.log("Category removed", category.name);
  }

  private async find(categoryId: string): Promise<Category> {
    const category = await this.deps.categories.getById(categoryId);
    if (!category) throw new NotFoundError("category");
    return category;
  }

  private log(action: string, targetName: string): Promise<void> {
    return this.deps.bus.publish({ type: "admin.acted", actorName: this.admin.name, action, targetName });
  }
}

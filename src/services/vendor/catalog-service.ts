import type { Identity } from "../../domain/auth.ts";
import { openStatuses } from "../../domain/booking.ts";
import { pricingUnits, type PricingPackage, type PricingPackageInput, type VendorService, type VendorServiceInput } from "../../domain/vendor.ts";
import { AccessDeniedError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, oneOf, optionalImage, requiredText, ValidationError, wholeNumber } from "../../lib/validation.ts";
import { requireVendorId } from "../auth/access-policy.ts";
import type { Needs } from "../system/runtime.ts";

/** Services and the fixed-price packages that belong to them. */
export class CatalogService {
  private readonly vendorId: string;
  private readonly deps: Needs<"services" | "packages" | "bookings" | "categories">;

  constructor(identity: Identity, deps: Needs<"services" | "packages" | "bookings" | "categories">) {
    this.vendorId = requireVendorId(identity);
    this.deps = deps;
  }

  async listServices(): Promise<VendorService[]> {
    return (await this.deps.services.list()).filter((service) => service.vendorId === this.vendorId);
  }

  async listPackages(): Promise<PricingPackage[]> {
    return (await this.deps.packages.list()).filter((item) => item.vendorId === this.vendorId);
  }

  async saveService(input: VendorServiceInput, serviceId?: string): Promise<void> {
    const current = serviceId ? await this.ownService(serviceId) : null;
    const name = requiredText(input.name, "Service name", 120);
    const id = serviceId ?? `service-${this.deps.createId()}`;
    if ((await this.listServices()).some((item) => item.id !== id && item.name.toLowerCase() === name.toLowerCase())) throw new ConflictError("You already have a service with that name.");
    const categories = (await this.deps.categories.list()).filter((category) => category.active).map((category) => category.name);
    if (!categories.includes(input.category)) throw new ValidationError("Choose a valid service category.");
    await this.deps.services.save({
      id, vendorId: this.vendorId, name, category: input.category,
      description: limitedText(input.description, "Service description", 400),
      startingPrice: wholeNumber(input.startingPrice, "Starting price", 1),
      unit: oneOf(input.unit, pricingUnits, "pricing unit"),
      maxGuests: input.maxGuests === null ? null : wholeNumber(input.maxGuests, "Most guests you can serve", 1, 5000),
      image: optionalImage(input.image), available: input.available, hiddenByAdmin: current?.hiddenByAdmin ?? false,
    });
  }

  async toggleAvailability(serviceId: string): Promise<void> {
    const service = await this.ownService(serviceId);
    await this.deps.services.save({ ...service, available: !service.available });
  }

  async deleteService(serviceId: string): Promise<void> {
    await this.ownService(serviceId);
    if ((await this.listPackages()).some((item) => item.serviceId === serviceId)) throw new ConflictError("Delete this service's packages first.");
    if ((await this.deps.bookings.list()).some((item) => item.serviceId === serviceId && openStatuses.includes(item.status))) {
      throw new ConflictError("This service has open bookings. Finish them first, or mark the service unavailable.");
    }
    await this.deps.services.delete(serviceId);
  }

  async savePackage(input: PricingPackageInput, packageId?: string): Promise<void> {
    if (packageId) await this.ownPackage(packageId);
    const service = await this.ownService(input.serviceId);
    const name = requiredText(input.name, "Package name", 120);
    const id = packageId ?? `package-${this.deps.createId()}`;
    if ((await this.listPackages()).some((item) => item.id !== id && item.serviceId === service.id && item.name.toLowerCase() === name.toLowerCase())) {
      throw new ConflictError("This service already has a package with that name.");
    }
    const features = input.features.map((feature) => limitedText(feature, "Each feature", 120)).filter(Boolean);
    if (features.length === 0) throw new ValidationError("List at least one included feature.");
    await this.deps.packages.save({
      id, vendorId: this.vendorId, serviceId: service.id, name, features,
      description: limitedText(input.description, "Package description", 400),
      price: wholeNumber(input.price, "Package price", 1), duration: requiredText(input.duration, "Duration", 60),
    });
  }

  /** Safe at any time: bookings keep their own copy of the package name and price. */
  async deletePackage(packageId: string): Promise<void> {
    await this.ownPackage(packageId);
    await this.deps.packages.delete(packageId);
  }

  private async ownService(serviceId: string): Promise<VendorService> {
    const service = await this.deps.services.getById(serviceId);
    if (!service) throw new NotFoundError("service");
    if (service.vendorId !== this.vendorId) throw new AccessDeniedError();
    return service;
  }

  private async ownPackage(packageId: string): Promise<PricingPackage> {
    const item = await this.deps.packages.getById(packageId);
    if (!item) throw new NotFoundError("package");
    if (item.vendorId !== this.vendorId) throw new AccessDeniedError();
    return item;
  }
}

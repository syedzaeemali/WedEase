import type { Identity } from "../../features/auth/model.ts";
import type { PricingPackage, PricingPackageInput, VendorService } from "../../features/vendor/model.ts";
import { limitedText, requiredText, ValidationError, wholeNumber } from "../../lib/validation.ts";
import type { CollectionRepository, ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireVendorId } from "../auth/access-policy.ts";

type Dependencies = {
  packages: CollectionRepository<PricingPackage>;
  services: ReadRepository<VendorService>;
  createId?: () => string;
};

export class PackageService {
  private readonly vendorId: string;
  private readonly packages: CollectionRepository<PricingPackage>;
  private readonly services: ReadRepository<VendorService>;
  private readonly createId: () => string;

  constructor(identity: Identity, { packages, services, createId }: Dependencies) {
    this.vendorId = requireVendorId(identity);
    this.packages = packages;
    this.services = services;
    this.createId = createId ?? (() => crypto.randomUUID());
  }

  async list(): Promise<PricingPackage[]> {
    return (await this.packages.list()).filter((item) => item.vendorId === this.vendorId);
  }

  async create(input: PricingPackageInput): Promise<void> {
    await this.store(`package-${this.createId()}`, input);
  }

  async update(packageId: string, input: PricingPackageInput): Promise<void> {
    await this.assertOwn(packageId);
    await this.store(packageId, input);
  }

  /** Safe at any time: bookings keep their own copy of the package name and price. */
  async delete(packageId: string): Promise<void> {
    await this.assertOwn(packageId);
    await this.packages.delete(packageId);
  }

  private async assertOwn(packageId: string): Promise<void> {
    const item = await this.packages.getById(packageId);
    if (!item) throw new ValidationError("That package no longer exists.");
    if (item.vendorId !== this.vendorId) throw new AccessDeniedError();
  }

  private async store(id: string, input: PricingPackageInput): Promise<void> {
    const name = requiredText(input.name, "Package name", 120);
    const service = await this.services.getById(input.serviceId);
    if (!service || service.vendorId !== this.vendorId) throw new ValidationError("Choose one of your own services.");
    const duplicate = (await this.list()).some((item) =>
      item.id !== id && item.serviceId === service.id && item.name.toLowerCase() === name.toLowerCase());
    if (duplicate) throw new ValidationError("This service already has a package with that name.");
    const features = input.features.map((feature) => limitedText(feature, "Each feature", 120)).filter(Boolean);
    if (features.length === 0) throw new ValidationError("List at least one included feature.");
    await this.packages.save({
      id,
      vendorId: this.vendorId,
      serviceId: service.id,
      name,
      description: limitedText(input.description, "Package description", 400),
      price: wholeNumber(input.price, "Package price", 0),
      features,
      duration: requiredText(input.duration, "Duration", 60),
    });
  }
}

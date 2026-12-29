import type { Identity } from "../../features/auth/model.ts";
import type { Booking } from "../../features/booking/model.ts";
import {
  pricingUnits, vendorCategories,
  type PricingPackage, type VendorService, type VendorServiceInput,
} from "../../features/vendor/model.ts";
import { limitedText, oneOf, requiredText, ValidationError, wholeNumber } from "../../lib/validation.ts";
import type { CollectionRepository, ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireVendorId } from "../auth/access-policy.ts";

type Dependencies = {
  services: CollectionRepository<VendorService>;
  packages: ReadRepository<PricingPackage>;
  bookings: ReadRepository<Booking>;
  createId?: () => string;
};

export class ServiceCatalogService {
  private readonly vendorId: string;
  private readonly services: CollectionRepository<VendorService>;
  private readonly packages: ReadRepository<PricingPackage>;
  private readonly bookings: ReadRepository<Booking>;
  private readonly createId: () => string;

  constructor(identity: Identity, { services, packages, bookings, createId }: Dependencies) {
    this.vendorId = requireVendorId(identity);
    this.services = services;
    this.packages = packages;
    this.bookings = bookings;
    this.createId = createId ?? (() => crypto.randomUUID());
  }

  async list(): Promise<VendorService[]> {
    return (await this.services.list()).filter((service) => service.vendorId === this.vendorId);
  }

  async create(input: VendorServiceInput): Promise<void> {
    await this.store(`service-${this.createId()}`, input);
  }

  async update(serviceId: string, input: VendorServiceInput): Promise<void> {
    await this.getOwn(serviceId);
    await this.store(serviceId, input);
  }

  async toggleAvailability(serviceId: string): Promise<void> {
    const service = await this.getOwn(serviceId);
    await this.services.save({ ...service, available: !service.available });
  }

  async delete(serviceId: string): Promise<void> {
    await this.getOwn(serviceId);
    if ((await this.packages.list()).some((item) => item.serviceId === serviceId)) {
      throw new ValidationError("Delete or move this service's packages first.");
    }
    if ((await this.bookings.list()).some((item) =>
      item.serviceId === serviceId && (item.status === "pending" || item.status === "confirmed"))) {
      throw new ValidationError("This service has open bookings. Finish them first, or mark the service unavailable.");
    }
    await this.services.delete(serviceId);
  }

  private async getOwn(serviceId: string): Promise<VendorService> {
    const service = await this.services.getById(serviceId);
    if (!service) throw new ValidationError("That service no longer exists.");
    if (service.vendorId !== this.vendorId) throw new AccessDeniedError();
    return service;
  }

  private async store(id: string, input: VendorServiceInput): Promise<void> {
    const name = requiredText(input.name, "Service name", 120);
    const duplicate = (await this.list()).some((item) => item.id !== id && item.name.toLowerCase() === name.toLowerCase());
    if (duplicate) throw new ValidationError("You already have a service with that name.");
    await this.services.save({
      id,
      vendorId: this.vendorId,
      name,
      category: oneOf(input.category, vendorCategories, "service category"),
      description: limitedText(input.description, "Service description", 400),
      startingPrice: wholeNumber(input.startingPrice, "Starting price", 1),
      unit: oneOf(input.unit, pricingUnits, "pricing unit"),
      available: input.available,
    });
  }
}

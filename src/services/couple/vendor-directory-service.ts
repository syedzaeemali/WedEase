import type { Booking } from "../../features/booking/model.ts";
import { isServiceBooked } from "../../features/booking/model.ts";
import type { VendorDetails, VendorListing, VendorSearchFilters } from "../../features/couple/directory-model.ts";
import { toPublicVendor, type PricingPackage, type VendorProfile, type VendorService } from "../../features/vendor/model.ts";
import { ValidationError, wholeNumber } from "../../lib/validation.ts";
import type { ReadRepository } from "../../repositories/shared/collection-repository.ts";
import type { VendorPricingStrategyRegistry } from "./vendor-pricing-strategy.ts";

export type MarketplaceReader = {
  vendors: ReadRepository<VendorProfile>;
  services: ReadRepository<VendorService>;
  packages: ReadRepository<PricingPackage>;
  bookings: ReadRepository<Booking>;
};

/** Reads the vendors' own records, so couples always see the same services and prices the vendor saved. */
export class VendorDirectoryService {
  private readonly source: MarketplaceReader;
  private readonly pricing: VendorPricingStrategyRegistry;

  constructor(source: MarketplaceReader, pricing: VendorPricingStrategyRegistry) {
    this.source = source;
    this.pricing = pricing;
  }

  async listCities(): Promise<string[]> {
    const vendors = await this.source.vendors.list();
    return [...new Set(vendors.filter((vendor) => vendor.status === "active").map((vendor) => vendor.city))].sort();
  }

  async search(filters: VendorSearchFilters): Promise<VendorListing[]> {
    const context = {
      guestCount: wholeNumber(filters.guestCount, "Guest count", 1),
      hours: wholeNumber(filters.hours, "Hours", 1),
    };
    const [vendors, services, bookings] = await Promise.all([
      this.source.vendors.list(), this.source.services.list(), this.source.bookings.list(),
    ]);
    const query = filters.query.trim().toLowerCase();
    const listings: VendorListing[] = [];
    for (const vendor of vendors) {
      if (vendor.status !== "active" || (filters.city !== "All" && vendor.city !== filters.city)) continue;
      const offered = services.filter((service) => service.vendorId === vendor.id && service.available &&
        (filters.category === "All" || service.category === filters.category));
      if (offered.length === 0) continue;
      const searchable = [vendor.businessName, vendor.category, vendor.city, vendor.description,
        ...offered.flatMap((service) => [service.name, service.category])].join(" ").toLowerCase();
      if (query && !searchable.includes(query)) continue;
      const estimatedPrice = Math.min(...offered.map((service) => this.pricing.quote(service, context).amount));
      if (filters.maxPrice !== null && estimatedPrice > filters.maxPrice) continue;
      listings.push({
        vendor: toPublicVendor(vendor),
        serviceNames: offered.map((service) => service.name),
        estimatedPrice,
        isAvailable: filters.eventDate
          ? offered.some((service) => !isServiceBooked(bookings, service.id, filters.eventDate))
          : null,
      });
    }
    return listings.sort((left, right) => left.estimatedPrice - right.estimatedPrice);
  }

  async getDetails(vendorId: string): Promise<VendorDetails> {
    const vendor = await this.source.vendors.getById(vendorId);
    if (!vendor || vendor.status !== "active") throw new ValidationError("This vendor is not available.");
    const [services, packages, bookings] = await Promise.all([
      this.source.services.list(), this.source.packages.list(), this.source.bookings.list(),
    ]);
    return {
      vendor: toPublicVendor(vendor),
      offers: services.filter((service) => service.vendorId === vendorId && service.available).map((service) => ({
        service,
        packages: packages.filter((item) => item.serviceId === service.id),
        // Dates only: other couples' names and prices are not exposed.
        bookedDates: bookings.filter((item) => item.serviceId === service.id && item.status === "confirmed").map((item) => item.eventDate),
      })),
    };
  }
}

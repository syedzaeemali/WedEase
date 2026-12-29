import type { Vendor, VendorListing, VendorSearchFilters } from "../../features/couple/vendor-model";
import type { VendorCatalogRepository } from "../../repositories/couple/seed-vendor-catalog-repository";
import { VendorPricingStrategyRegistry } from "./vendor-pricing-strategy";

export class VendorDirectoryService {
  private readonly repository: VendorCatalogRepository;
  private readonly pricing: VendorPricingStrategyRegistry;

  constructor(repository: VendorCatalogRepository, pricing = new VendorPricingStrategyRegistry()) {
    this.repository = repository;
    this.pricing = pricing;
  }

  async search(filters: VendorSearchFilters): Promise<VendorListing[]> {
    const vendors = await this.repository.list();
    const query = filters.query.trim().toLowerCase();
    return vendors
      .filter((vendor) => filters.category === "All" || vendor.category === filters.category)
      .filter((vendor) => filters.city === "All" || vendor.city === filters.city)
      .filter((vendor) => !query || `${vendor.name} ${vendor.category} ${vendor.city} ${vendor.description}`.toLowerCase().includes(query))
      .map((vendor: Vendor): VendorListing => {
        const estimate = this.pricing.estimate(vendor, {
          guestCount: Math.max(1, filters.guestCount),
          eventDate: filters.eventDate,
        });
        return {
          vendor,
          estimatedPrice: estimate.amount,
          hasPeakSurcharge: estimate.hasPeakSurcharge,
          isAvailable: filters.eventDate ? vendor.availableDates.includes(filters.eventDate) : null,
        };
      })
      .filter((listing) => filters.maxPrice === null || listing.estimatedPrice <= filters.maxPrice)
      .sort((left, right) => left.estimatedPrice - right.estimatedPrice);
  }
}

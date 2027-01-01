import { isVendorTaken } from "../../domain/booking.ts";
import { averageRating, isOpen, toPublicVendor, type PricingPackage, type PublicVendor, type Review, type VendorProfile, type VendorService } from "../../domain/vendor.ts";
import { NotFoundError } from "../../lib/errors.ts";
import { wholeNumber } from "../../lib/validation.ts";
import type { PriceCalculator } from "../pricing/price-calculator.ts";
import { today, type Clock } from "../system/clock.ts";
import type { ReadOnly } from "../system/read-only.ts";

export type VendorSearchFilters = { query: string; category: string; city: string; eventDate: string; guestCount: number; hours: number; maxPrice: number | null };
export type VendorListing = {
  vendor: PublicVendor; serviceNames: string[]; rating: number | null; reviewCount: number;
  /** Lowest estimate among the matching services, with surcharge and tax. */
  estimatedPrice: number;
  /** Null until a date is picked. */
  isAvailable: boolean | null;
};
export type VendorDetails = {
  vendor: PublicVendor; reviews: Review[]; rating: number | null;
  offers: { service: VendorService; packages: PricingPackage[] }[];
  /** Dates only: other couples' names and prices are not exposed. */
  unavailableDates: string[];
};

type Sources = ReadOnly<"vendors" | "services" | "packages" | "bookings" | "blockedDates" | "reviews"> & { clock: Clock };

/** Read-only view of the marketplace for couples and planners. */
export class VendorDirectoryService {
  private readonly source: Sources;
  private readonly prices: PriceCalculator;

  constructor(source: Sources, prices: PriceCalculator) {
    this.source = source;
    this.prices = prices;
  }

  async listCities(): Promise<string[]> {
    return [...new Set((await this.approved()).map((vendor) => vendor.city))].sort();
  }

  async search(filters: VendorSearchFilters): Promise<VendorListing[]> {
    const context = { guests: wholeNumber(filters.guestCount, "Guest count", 1, 5000), hours: wholeNumber(filters.hours, "Hours", 1, 72) };
    const [vendors, services, bookings, blocked, reviews] = await Promise.all([
      this.approved(), this.source.services.list(), this.source.bookings.list(), this.source.blockedDates.list(), this.source.reviews.list(),
    ]);
    const query = filters.query.trim().toLowerCase();
    const priceDate = filters.eventDate || today(this.source.clock);
    return vendors.flatMap((vendor): VendorListing[] => {
      if (filters.city !== "All" && vendor.city !== filters.city) return [];
      const offered = services.filter((service) => service.vendorId === vendor.id && isOpen(service) &&
        (filters.category === "All" || service.category === filters.category));
      if (offered.length === 0) return [];
      const searchable = [vendor.businessName, vendor.category, vendor.city, vendor.description, ...offered.map((service) => service.name)].join(" ").toLowerCase();
      if (!searchable.includes(query)) return [];
      const estimatedPrice = Math.min(...offered.map((service) => this.prices.estimate(service, null, vendor, priceDate, context).total));
      if (filters.maxPrice !== null && estimatedPrice > filters.maxPrice) return [];
      const isAvailable = filters.eventDate
        ? !isVendorTaken(bookings, vendor.id, filters.eventDate) && !blocked.some((item) => item.vendorId === vendor.id && item.date === filters.eventDate)
        : null;
      return [{
        vendor: toPublicVendor(vendor), serviceNames: offered.map((service) => service.name), estimatedPrice, isAvailable,
        rating: averageRating(reviews, vendor.id), reviewCount: reviews.filter((review) => review.vendorId === vendor.id).length,
      }];
    }).sort((left, right) => left.estimatedPrice - right.estimatedPrice);
  }

  async getDetails(vendorId: string): Promise<VendorDetails> {
    const vendor = (await this.approved()).find((item) => item.id === vendorId);
    if (!vendor) throw new NotFoundError("vendor");
    const [services, packages, bookings, blocked, reviews] = await Promise.all([
      this.source.services.list(), this.source.packages.list(), this.source.bookings.list(), this.source.blockedDates.list(), this.source.reviews.list(),
    ]);
    const taken = bookings.map((booking) => booking.eventDate).filter((date) => isVendorTaken(bookings, vendorId, date));
    return {
      vendor: toPublicVendor(vendor),
      rating: averageRating(reviews, vendorId),
      reviews: reviews.filter((review) => review.vendorId === vendorId),
      offers: services.filter((service) => service.vendorId === vendorId && isOpen(service))
        .map((service) => ({ service, packages: packages.filter((item) => item.serviceId === service.id) })),
      unavailableDates: [...new Set([...taken, ...blocked.filter((item) => item.vendorId === vendorId).map((item) => item.date)])].sort(),
    };
  }

  private async approved(): Promise<VendorProfile[]> {
    return (await this.source.vendors.list()).filter((vendor) => vendor.status === "approved");
  }
}

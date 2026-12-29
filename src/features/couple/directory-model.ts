import type { PricingPackage, PublicVendor, VendorCategory, VendorService } from "../vendor/model.ts";

export type VendorSearchFilters = {
  query: string;
  category: VendorCategory | "All";
  city: string | "All";
  eventDate: string;
  guestCount: number;
  hours: number;
  maxPrice: number | null;
};

export type VendorListing = {
  vendor: PublicVendor;
  serviceNames: string[];
  /** Lowest estimate among the vendor's bookable services. */
  estimatedPrice: number;
  /** Null until the couple picks a date. */
  isAvailable: boolean | null;
};

export type ServiceOffer = { service: VendorService; packages: PricingPackage[]; bookedDates: string[] };
export type VendorDetails = { vendor: PublicVendor; offers: ServiceOffer[] };

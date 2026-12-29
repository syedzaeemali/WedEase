export type VendorPricingModel = "flat" | "perGuest" | "perHour";
export type VendorCategory = "Venue" | "Catering" | "Photography" | "Decoration" | "Music";

export type Vendor = {
  id: string;
  name: string;
  category: VendorCategory;
  city: string;
  description: string;
  pricingModel: VendorPricingModel;
  basePrice: number;
  minimumHours: number;
  peakSeasonSurchargePercent: number;
  peakDates: string[];
  availableDates: string[];
  rating: number;
};

export type VendorSearchFilters = {
  query: string;
  category: VendorCategory | "All";
  city: string | "All";
  eventDate: string;
  guestCount: number;
  maxPrice: number | null;
};

export type VendorListing = {
  vendor: Vendor;
  estimatedPrice: number;
  isAvailable: boolean | null;
  hasPeakSurcharge: boolean;
};

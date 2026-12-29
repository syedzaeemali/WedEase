import { hasStrings, isAmount, isRecord } from "../../lib/guards.ts";

export const vendorCategories = [
  "Venue", "Catering", "Decoration", "Photography", "Makeup & Styling", "Music & Entertainment", "Other",
] as const;
export type VendorCategory = (typeof vendorCategories)[number];

export const pricingUnits = ["per event", "per guest", "per hour"] as const;
export type PricingUnit = (typeof pricingUnits)[number];

export const vendorStatuses = ["active", "inactive"] as const;
export type VendorStatus = (typeof vendorStatuses)[number];

export type VendorProfile = {
  /** This is the vendorId used by services, packages, bookings and vendor accounts. */
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  category: VendorCategory;
  city: string;
  description: string;
  /** Changed only by an admin. Inactive vendors are hidden from couples. */
  status: VendorStatus;
};
export type VendorProfileInput = Omit<VendorProfile, "id" | "status">;

/** What couples may see. Private contact details are left out on purpose. */
export type PublicVendor = Pick<VendorProfile, "id" | "businessName" | "category" | "city" | "description">;

export type VendorService = {
  id: string;
  vendorId: string;
  name: string;
  category: VendorCategory;
  description: string;
  startingPrice: number;
  unit: PricingUnit;
  available: boolean;
};
export type VendorServiceInput = Omit<VendorService, "id" | "vendorId">;

export type PricingPackage = {
  id: string;
  vendorId: string;
  serviceId: string;
  name: string;
  description: string;
  price: number;
  features: string[];
  duration: string;
};
export type PricingPackageInput = Omit<PricingPackage, "id" | "vendorId">;

export function toPublicVendor(vendor: VendorProfile): PublicVendor {
  const { id, businessName, category, city, description } = vendor;
  return { id, businessName, category, city, description };
}

export function isVendorProfile(value: unknown): value is VendorProfile {
  return isRecord(value) &&
    hasStrings(value, ["id", "businessName", "ownerName", "email", "phone", "city", "description"]) &&
    vendorCategories.includes(value.category as VendorCategory) && vendorStatuses.includes(value.status as VendorStatus);
}

export function isVendorService(value: unknown): value is VendorService {
  return isRecord(value) && hasStrings(value, ["id", "vendorId", "name", "description"]) &&
    vendorCategories.includes(value.category as VendorCategory) && isAmount(value.startingPrice) &&
    pricingUnits.includes(value.unit as PricingUnit) && typeof value.available === "boolean";
}

export function isPricingPackage(value: unknown): value is PricingPackage {
  return isRecord(value) && hasStrings(value, ["id", "vendorId", "serviceId", "name", "description", "duration"]) &&
    isAmount(value.price) && Array.isArray(value.features) && value.features.every((feature) => typeof feature === "string");
}

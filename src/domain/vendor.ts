import { shape } from "../lib/guards.ts";
import type { Lifecycle } from "./lifecycle.ts";

export type Category = { id: string; name: string; active: boolean };
export const isCategory = shape<Category>({ id: "string", name: "string", active: "boolean" });

export const pricingUnits = ["per event", "per guest", "per hour"] as const;
export type PricingUnit = (typeof pricingUnits)[number];

export const vendorStatuses = ["registered", "under review", "approved", "rejected", "suspended"] as const;
export type VendorStatus = (typeof vendorStatuses)[number];

export const vendorLifecycle: Lifecycle<VendorStatus> = {
  registered: ["under review"],
  "under review": ["approved", "rejected"],
  approved: ["suspended"],
  rejected: ["under review"],
  suspended: ["approved"],
};

/** Cancel at least `daysBefore` days ahead and this share of the money paid comes back. */
export type RefundTier = { daysBefore: number; refundPercent: number };

/** Rates and rules the vendor sets once and every price, plan and refund follows. */
export type VendorTerms = {
  peakMonths: number[];
  peakSurchargePercent: number;
  taxPercent: number;
  depositPercent: number;
  refundTiers: RefundTier[];
};

export type VendorProfile = VendorTerms & {
  /** This is the vendorId used by services, packages, bookings and vendor accounts. */
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  phone: string;
  category: string;
  city: string;
  description: string;
  image: string | null;
  /** The only status of a vendor account. Changed by an admin; only approved vendors are listed and can sign in. */
  status: VendorStatus;
  statusReason: string | null;
};
export type VendorProfileInput = Pick<VendorProfile, "businessName" | "ownerName" | "email" | "phone" | "category" | "city" | "description" | "image">;

export const defaultTerms: VendorTerms = {
  peakMonths: [11, 12], peakSurchargePercent: 0, taxPercent: 16, depositPercent: 25,
  refundTiers: [{ daysBefore: 60, refundPercent: 100 }, { daysBefore: 30, refundPercent: 50 }],
};

/** What couples may see. Private contact details are left out on purpose. */
export type PublicVendor = Omit<VendorProfile, "ownerName" | "email" | "phone" | "status" | "statusReason">;

export function toPublicVendor(vendor: VendorProfile): PublicVendor {
  const { id, businessName, category, city, description, image, peakMonths, peakSurchargePercent, taxPercent, depositPercent, refundTiers } = vendor;
  return { id, businessName, category, city, description, image, peakMonths, peakSurchargePercent, taxPercent, depositPercent, refundTiers };
}

export type VendorService = {
  id: string;
  vendorId: string;
  name: string;
  category: string;
  description: string;
  startingPrice: number;
  unit: PricingUnit;
  /** Largest number of guests the vendor can serve. Null means no limit. */
  maxGuests: number | null;
  image: string | null;
  available: boolean;
  /** Set by an admin. The vendor can see it but cannot change it. */
  hiddenByAdmin: boolean;
};
export type VendorServiceInput = Omit<VendorService, "id" | "vendorId" | "hiddenByAdmin">;

/** A listing is open when the vendor offers it and no admin has hidden it. */
export const isOpen = (service: VendorService) => service.available && !service.hiddenByAdmin;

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

/** A date the vendor closed. Booked dates come from bookings, so they are never stored twice. */
export type BlockedDate = { id: string; vendorId: string; date: string; reason: string };
export type Review = { id: string; vendorId: string; bookingId: string; coupleId: string; coupleName: string; rating: number; comment: string; createdAt: string };

/** A bundle holds services or other bundles, so a big bundle can reuse a small one. */
export type BundleItem = { kind: "service"; serviceId: string } | { kind: "bundle"; bundleId: string };
export type Bundle = { id: string; name: string; tagline: string; discountPercent: number; items: BundleItem[] };

export const isVendorProfile = shape<VendorProfile>({
  id: "string", businessName: "string", ownerName: "string", email: "string", phone: "string", category: "string", city: "string",
  description: "string", image: "string?", status: vendorStatuses, statusReason: "string?", peakMonths: "list",
  peakSurchargePercent: "amount", taxPercent: "amount", depositPercent: "amount", refundTiers: "list",
});
export const isVendorService = shape<VendorService>({
  id: "string", vendorId: "string", name: "string", category: "string", description: "string", startingPrice: "amount",
  unit: pricingUnits, maxGuests: "amount?", image: "string?", available: "boolean", hiddenByAdmin: "boolean",
});
export const isPricingPackage = shape<PricingPackage>({
  id: "string", vendorId: "string", serviceId: "string", name: "string", description: "string", price: "amount", features: "list", duration: "string",
});
export const isBlockedDate = shape<BlockedDate>({ id: "string", vendorId: "string", date: "string", reason: "string" });
export const isReview = shape<Review>({
  id: "string", vendorId: "string", bookingId: "string", coupleId: "string", coupleName: "string", rating: "amount", comment: "string", createdAt: "string",
});
export const isBundle = shape<Bundle>({ id: "string", name: "string", tagline: "string", discountPercent: "amount", items: "list" });

export function averageRating(reviews: Review[], vendorId: string): number | null {
  const own = reviews.filter((review) => review.vendorId === vendorId);
  return own.length ? Math.round((own.reduce((sum, review) => sum + review.rating, 0) / own.length) * 10) / 10 : null;
}

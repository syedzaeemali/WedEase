export const vendorNavigation = [
  { icon: "⌂", name: "Dashboard" },
  { icon: "♙", name: "Business Profile" },
  { icon: "◉", name: "Services & Pricing" },
  { icon: "▤", name: "Booking Requests" },
] as const;

export type VendorSection = (typeof vendorNavigation)[number]["name"];

export const vendorCategories = [
  "Venue",
  "Catering",
  "Decoration",
  "Photography",
  "Makeup & Styling",
  "Music & Entertainment",
  "Other",
] as const;
export type VendorCategory = (typeof vendorCategories)[number];

export const pricingUnits = ["per event", "per guest", "per hour"] as const;
export type PricingUnit = (typeof pricingUnits)[number];

export type VendorProfile = {
  businessName: string;
  category: VendorCategory;
  city: string;
  phone: string;
  email: string;
  description: string;
};

export type VendorService = {
  id: string;
  name: string;
  description: string;
  price: number;
  unit: PricingUnit;
  isActive: boolean;
};
export type VendorServiceInput = Omit<VendorService, "id">;

export type VendorWorkspaceState = {
  profile: VendorProfile;
  services: VendorService[];
};

export function getServiceCounts(services: VendorService[]): { active: number; hidden: number } {
  const active = services.filter((service) => service.isActive).length;
  return { active, hidden: services.length - active };
}

export function getProfileCompletion(profile: VendorProfile): number {
  const fields = [
    profile.businessName, profile.category, profile.city,
    profile.phone, profile.email, profile.description,
  ];
  return Math.round((fields.filter((field) => field.trim()).length / fields.length) * 100);
}

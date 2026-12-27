export type BundleServiceLine = {
  category: string;
  description: string;
  listPrice: number;
};

export type BundlePackage = {
  id: string;
  name: string;
  tagline: string;
  discountPercent: number;
  services: BundleServiceLine[];
};

export type BundlePriceSummary = {
  listPrice: number;
  discountAmount: number;
  totalPrice: number;
};

export type ComplaintCategory =
  | "Service quality"
  | "Billing or payment"
  | "Communication"
  | "Agreement or cancellation"
  | "Other";

export type ComplaintStatus = "Open" | "In Review" | "Resolved";

export type VendorComplaint = {
  id: string;
  vendorName: string;
  eventName: string;
  category: ComplaintCategory;
  details: string;
  status: ComplaintStatus;
  filedAt: string;
};

export type VendorComplaintInput = Omit<VendorComplaint, "id" | "status" | "filedAt">;

export type CoupleEngagementState = {
  selectedPackageId: string | null;
  complaints: VendorComplaint[];
};

export const emptyCoupleEngagementState: CoupleEngagementState = {
  selectedPackageId: null,
  complaints: [],
};

export function getBundlePriceSummary(bundle: BundlePackage): BundlePriceSummary {
  const listPrice = bundle.services.reduce((total, service) => total + service.listPrice, 0);
  const discountAmount = Math.round((listPrice * bundle.discountPercent) / 100);
  return { listPrice, discountAmount, totalPrice: listPrice - discountAmount };
}

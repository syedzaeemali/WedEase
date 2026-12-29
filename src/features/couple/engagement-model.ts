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

interface PriceComponent {
  getPrice(): number;
}

class ServicePriceLeaf implements PriceComponent {
  private readonly service: BundleServiceLine;

  constructor(service: BundleServiceLine) {
    this.service = service;
  }

  getPrice(): number {
    return this.service.listPrice;
  }
}

class BundlePriceComposite implements PriceComponent {
  private readonly children: PriceComponent[];

  constructor(children: PriceComponent[]) {
    this.children = children;
  }

  getPrice(): number {
    return this.children.reduce((total, child) => total + child.getPrice(), 0);
  }
}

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
  const packagePrice = new BundlePriceComposite(bundle.services.map((service) => new ServicePriceLeaf(service)));
  const listPrice = packagePrice.getPrice();
  const discountAmount = Math.round((listPrice * bundle.discountPercent) / 100);
  return { listPrice, discountAmount, totalPrice: listPrice - discountAmount };
}

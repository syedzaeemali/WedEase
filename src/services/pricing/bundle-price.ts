import type { Bundle } from "../../domain/vendor.ts";

export type BundleLeaf = { serviceId: string; price: number; discountPercent: number };

/** Composite: a single service and a whole bundle answer the same two questions. */
export interface BundlePart {
  getPrice(): number;
  /** The services inside, each with the discount it gets from every bundle around it. */
  getServices(outerDiscount?: number): BundleLeaf[];
}

class ServicePart implements BundlePart {
  private readonly serviceId: string;
  private readonly price: number;

  constructor(serviceId: string, price: number) {
    this.serviceId = serviceId;
    this.price = price;
  }

  getPrice(): number { return this.price; }
  getServices(outerDiscount = 0): BundleLeaf[] {
    return [{ serviceId: this.serviceId, price: this.price, discountPercent: Math.round(outerDiscount * 10) / 10 }];
  }
}

class BundleGroup implements BundlePart {
  private readonly parts: BundlePart[];
  private readonly discountPercent: number;

  constructor(parts: BundlePart[], discountPercent: number) {
    this.parts = parts;
    this.discountPercent = discountPercent;
  }

  getPrice(): number {
    const sum = this.parts.reduce((total, part) => total + part.getPrice(), 0);
    return Math.round(sum * (1 - this.discountPercent / 100));
  }

  getServices(outerDiscount = 0): BundleLeaf[] {
    const combined = 100 - ((100 - outerDiscount) * (100 - this.discountPercent)) / 100;
    return this.parts.flatMap((part) => part.getServices(combined));
  }
}

/** Builds the tree. A bundle that contains itself is refused instead of looping for ever. */
export function buildBundle(bundle: Bundle, bundles: Bundle[], priceOf: (serviceId: string) => number, path: string[] = []): BundlePart {
  if (path.includes(bundle.id)) throw new Error(`Bundle "${bundle.name}" contains itself.`);
  return new BundleGroup(bundle.items.map((item) => {
    if (item.kind === "service") return new ServicePart(item.serviceId, priceOf(item.serviceId));
    const inner = bundles.find((candidate) => candidate.id === item.bundleId);
    if (!inner) throw new Error(`Bundle "${item.bundleId}" was not found.`);
    return buildBundle(inner, bundles, priceOf, [...path, bundle.id]);
  }), bundle.discountPercent);
}

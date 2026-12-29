import type { Vendor } from "../../features/couple/vendor-model";

export interface VendorCatalogRepository {
  list(): Promise<Vendor[]>;
}

export class SeedVendorCatalogRepository implements VendorCatalogRepository {
  private readonly vendors: Vendor[];
  private readonly simulateLatency: () => Promise<void>;

  constructor(vendors: Vendor[], simulateLatency: () => Promise<void> = () => new Promise((resolve) => setTimeout(resolve, 120))) {
    this.vendors = vendors;
    this.simulateLatency = simulateLatency;
  }

  async list(): Promise<Vendor[]> {
    await this.simulateLatency();
    return structuredClone(this.vendors);
  }
}

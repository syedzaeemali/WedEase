import {
  pricingUnits,
  vendorCategories,
  type PricingUnit,
  type VendorCategory,
  type VendorWorkspaceState,
} from "../../features/vendor/model.ts";

export const VENDOR_WORKSPACE_STORAGE_KEY = "wedease.vendor-workspace.v1";

export interface VendorWorkspaceRepository {
  load(): Promise<VendorWorkspaceState>;
  save(state: VendorWorkspaceState): Promise<void>;
}

type StoragePort = Pick<Storage, "getItem" | "setItem">;
type StorageProvider = () => StoragePort;

export class VendorStorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "VendorStorageError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isVendorWorkspace(value: unknown): value is VendorWorkspaceState {
  if (!isRecord(value) || !isRecord(value.profile) || !Array.isArray(value.services)) return false;
  const { profile, services } = value;
  return isString(profile.businessName) && vendorCategories.includes(profile.category as VendorCategory) &&
    isString(profile.city) && isString(profile.phone) && isString(profile.email) && isString(profile.description) &&
    services.every((service) =>
      isRecord(service) && isString(service.id) && isString(service.name) && isString(service.description) &&
      typeof service.price === "number" && Number.isFinite(service.price) &&
      pricingUnits.includes(service.unit as PricingUnit) && typeof service.isActive === "boolean",
    );
}

export class LocalStorageVendorWorkspaceRepository implements VendorWorkspaceRepository {
  private readonly seed: VendorWorkspaceState;
  private readonly getStorage: StorageProvider;

  constructor(seed: VendorWorkspaceState, getStorage: StorageProvider = () => window.localStorage) {
    this.seed = seed;
    this.getStorage = getStorage;
  }

  async load(): Promise<VendorWorkspaceState> {
    try {
      const serialized = this.getStorage().getItem(VENDOR_WORKSPACE_STORAGE_KEY);
      if (serialized === null) return structuredClone(this.seed);
      const parsed: unknown = JSON.parse(serialized);
      if (!isVendorWorkspace(parsed)) throw new VendorStorageError("Saved vendor data has an unsupported shape.");
      return parsed;
    } catch (error) {
      if (error instanceof VendorStorageError) throw error;
      throw new VendorStorageError("Vendor data could not be loaded from this browser.", { cause: error });
    }
  }

  async save(state: VendorWorkspaceState): Promise<void> {
    try {
      this.getStorage().setItem(VENDOR_WORKSPACE_STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      throw new VendorStorageError("Vendor data could not be saved in this browser.", { cause: error });
    }
  }
}

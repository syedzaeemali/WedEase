import type { CoupleEngagementState, ComplaintCategory, ComplaintStatus } from "../../features/couple/engagement-model.ts";

export const COUPLE_ENGAGEMENT_STORAGE_KEY = "wedease.couple-engagement.v1";

export interface CoupleEngagementRepository {
  load(): Promise<CoupleEngagementState>;
  save(state: CoupleEngagementState): Promise<void>;
}

type StoragePort = Pick<Storage, "getItem" | "setItem">;
type StorageProvider = () => StoragePort;

const complaintCategories: ComplaintCategory[] = [
  "Service quality",
  "Billing or payment",
  "Communication",
  "Agreement or cancellation",
  "Other",
];
const complaintStatuses: ComplaintStatus[] = ["Open", "In Review", "Resolved"];

export class EngagementStorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EngagementStorageError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isEngagementState(value: unknown): value is CoupleEngagementState {
  if (!isRecord(value)) return false;
  if (value.selectedPackageId !== null && !isString(value.selectedPackageId)) return false;
  return Array.isArray(value.complaints) && value.complaints.every((complaint) =>
    isRecord(complaint) && isString(complaint.id) && isString(complaint.vendorName) &&
    isString(complaint.eventName) && complaintCategories.includes(complaint.category as ComplaintCategory) &&
    isString(complaint.details) && complaintStatuses.includes(complaint.status as ComplaintStatus) &&
    isString(complaint.filedAt) && !Number.isNaN(Date.parse(complaint.filedAt)),
  );
}

export class LocalStorageCoupleEngagementRepository implements CoupleEngagementRepository {
  private readonly seed: CoupleEngagementState;
  private readonly getStorage: StorageProvider;
  private readonly storageKey: string;

  constructor(seed: CoupleEngagementState, getStorage: StorageProvider = () => window.localStorage, ownerId?: string) {
    this.seed = seed;
    this.getStorage = getStorage;
    // Each couple has a separate record, the same as the planning workspace.
    this.storageKey = ownerId ? `${COUPLE_ENGAGEMENT_STORAGE_KEY}.${ownerId}` : COUPLE_ENGAGEMENT_STORAGE_KEY;
  }

  async load(): Promise<CoupleEngagementState> {
    try {
      const serialized = this.getStorage().getItem(this.storageKey);
      if (serialized === null) return structuredClone(this.seed);
      const parsed: unknown = JSON.parse(serialized);
      if (!isEngagementState(parsed)) throw new EngagementStorageError("Saved package and complaint data has an unsupported shape.");
      return parsed;
    } catch (error) {
      if (error instanceof EngagementStorageError) throw error;
      throw new EngagementStorageError("Package and complaint data could not be loaded from this browser.", { cause: error });
    }
  }

  async save(state: CoupleEngagementState): Promise<void> {
    try {
      this.getStorage().setItem(this.storageKey, JSON.stringify(state));
    } catch (error) {
      throw new EngagementStorageError("Package and complaint data could not be saved in this browser.", { cause: error });
    }
  }
}

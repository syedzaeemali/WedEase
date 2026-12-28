import type {
  BundlePackage,
  CoupleEngagementState,
  ComplaintCategory,
  VendorComplaint,
  VendorComplaintInput,
} from "../../features/couple/engagement-model.ts";
import type { CoupleEngagementRepository } from "../../repositories/couple/local-storage-engagement-repository.ts";

const complaintCategories: ComplaintCategory[] = [
  "Service quality",
  "Billing or payment",
  "Communication",
  "Agreement or cancellation",
  "Other",
];

export class CoupleEngagementValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoupleEngagementValidationError";
  }
}

type IdFactory = () => string;
type DelayProvider = () => Promise<void>;
type TimestampProvider = () => string;

function requiredText(value: string, label: string, maxLength: number): string {
  const normalized = value.trim();
  if (!normalized) throw new CoupleEngagementValidationError(`${label} is required.`);
  if (normalized.length > maxLength) throw new CoupleEngagementValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return normalized;
}

export class CoupleEngagementService {
  private readonly repository: CoupleEngagementRepository;
  private readonly bundles: BundlePackage[];
  private readonly createId: IdFactory;
  private readonly simulateLatency: DelayProvider;
  private readonly now: TimestampProvider;

  constructor(
    repository: CoupleEngagementRepository,
    bundles: BundlePackage[],
    createId: IdFactory = () => crypto.randomUUID(),
    simulateLatency: DelayProvider = () => new Promise((resolve) => setTimeout(resolve, 120)),
    now: TimestampProvider = () => new Date().toISOString(),
  ) {
    this.repository = repository;
    this.bundles = bundles;
    this.createId = createId;
    this.simulateLatency = simulateLatency;
    this.now = now;
  }

  async getState(): Promise<CoupleEngagementState> {
    await this.simulateLatency();
    return this.repository.load();
  }

  async selectBundle(bundleId: string | null): Promise<CoupleEngagementState> {
    if (bundleId !== null && !this.bundles.some((bundle) => bundle.id === bundleId)) {
      throw new CoupleEngagementValidationError("That package is no longer available.");
    }
    return this.change((state) => { state.selectedPackageId = bundleId; });
  }

  async fileComplaint(input: VendorComplaintInput): Promise<CoupleEngagementState> {
    const vendorName = requiredText(input.vendorName, "Vendor name", 120);
    const eventName = input.eventName.trim();
    if (eventName.length > 120) throw new CoupleEngagementValidationError("Event name must be 120 characters or fewer.");
    if (!complaintCategories.includes(input.category)) {
      throw new CoupleEngagementValidationError("Choose a valid complaint category.");
    }
    const details = requiredText(input.details, "Complaint details", 1200);
    if (details.length < 20) throw new CoupleEngagementValidationError("Please provide at least 20 characters so the complaint has enough detail.");

    return this.change((state) => {
      const complaint: VendorComplaint = {
        id: this.createId(),
        vendorName,
        eventName,
        category: input.category,
        details,
        status: "Open",
        filedAt: this.now(),
      };
      state.complaints = [complaint, ...state.complaints];
    });
  }

  private async change(update: (state: CoupleEngagementState) => void): Promise<CoupleEngagementState> {
    await this.simulateLatency();
    const state = structuredClone(await this.repository.load());
    update(state);
    await this.repository.save(state);
    return state;
  }
}

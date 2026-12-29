import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COUPLE_ENGAGEMENT_STORAGE_KEY,
  EngagementStorageError,
  LocalStorageCoupleEngagementRepository,
  type CoupleEngagementRepository,
} from "../src/repositories/couple/local-storage-engagement-repository.ts";
import {
  CoupleEngagementService,
  CoupleEngagementValidationError,
} from "../src/services/couple/couple-engagement-service.ts";
import { getBundlePriceSummary, type BundlePackage, type CoupleEngagementState } from "../src/features/couple/engagement-model.ts";

const bundles: BundlePackage[] = [
  {
    id: "sample-bundle",
    name: "Sample Bundle",
    tagline: "A test package",
    discountPercent: 10,
    services: [
      { category: "Venue", description: "Venue service", listPrice: 100000 },
      { category: "Catering", description: "Dinner service", listPrice: 50000 },
    ],
  },
];

class MemoryEngagementRepository implements CoupleEngagementRepository {
  value: CoupleEngagementState = { selectedPackageId: null, complaints: [] };
  writes = 0;

  async load() {
    return structuredClone(this.value);
  }

  async save(state: CoupleEngagementState) {
    this.value = structuredClone(state);
    this.writes += 1;
  }
}

function makeService() {
  const repository = new MemoryEngagementRepository();
  let sequence = 0;
  const service = new CoupleEngagementService(
    repository,
    bundles,
    () => `complaint-${++sequence}`,
    async () => {},
    () => "2026-12-27T12:00:00.000Z",
  );
  return { repository, service };
}

test("bundle pricing reports the listed total, percentage saving, and final price", () => {
  assert.deepEqual(getBundlePriceSummary(bundles[0]), {
    listPrice: 150000,
    discountAmount: 15000,
    totalPrice: 135000,
  });
});

test("couple can select and clear a seeded bundle through the repository", async () => {
  const { repository, service } = makeService();
  assert.equal((await service.selectBundle("sample-bundle")).selectedPackageId, "sample-bundle");
  assert.equal((await service.selectBundle(null)).selectedPackageId, null);
  assert.equal(repository.writes, 2);
});

test("service rejects an unknown bundle without changing saved state", async () => {
  const { repository, service } = makeService();
  await assert.rejects(service.selectBundle("missing-bundle"), CoupleEngagementValidationError);
  assert.equal(repository.writes, 0);
  assert.equal(repository.value.selectedPackageId, null);
});

test("complaint text is trimmed and a new complaint starts open with a timestamp", async () => {
  const { repository, service } = makeService();
  const state = await service.fileComplaint({
    vendorName: "  Garden Marquee  ",
    eventName: "  Mehndi  ",
    category: "Service quality",
    details: "  The agreed stage setup was not provided on the event date.  ",
  });
  assert.equal(state.complaints.length, 1);
  assert.deepEqual(state.complaints[0], {
    id: "complaint-1",
    vendorName: "Garden Marquee",
    eventName: "Mehndi",
    category: "Service quality",
    details: "The agreed stage setup was not provided on the event date.",
    status: "Open",
    filedAt: "2026-12-27T12:00:00.000Z",
  });
  assert.equal(repository.writes, 1);
});

test("complaint validation rejects missing vendor names and too-short details", async () => {
  const { repository, service } = makeService();
  await assert.rejects(service.fileComplaint({
    vendorName: "  ", eventName: "", category: "Other", details: "A sufficiently long explanation.",
  }), /Vendor name is required/);
  await assert.rejects(service.fileComplaint({
    vendorName: "Planner", eventName: "", category: "Other", details: "Too short.",
  }), /at least 20 characters/);
  assert.equal(repository.writes, 0);
});

test("engagement repository loads its seed and persists a versioned state", async () => {
  const values = new Map<string, string>();
  const repository = new LocalStorageCoupleEngagementRepository(
    { selectedPackageId: null, complaints: [] },
    () => ({ getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } }),
  );
  assert.deepEqual(await repository.load(), { selectedPackageId: null, complaints: [] });
  const state: CoupleEngagementState = { selectedPackageId: "sample-bundle", complaints: [] };
  await repository.save(state);
  assert.equal(values.has(COUPLE_ENGAGEMENT_STORAGE_KEY), true);
  assert.deepEqual(await repository.load(), state);
});

test("engagement repository reports malformed saved JSON", async () => {
  const repository = new LocalStorageCoupleEngagementRepository(
    { selectedPackageId: null, complaints: [] },
    () => ({ getItem: () => "{invalid", setItem: () => {} }),
  );
  await assert.rejects(repository.load(), EngagementStorageError);
});

test("each couple keeps a separate package and complaint record", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const seed = { selectedPackageId: null, complaints: [] };
  const first = new LocalStorageCoupleEngagementRepository(seed, () => storage, "couple-one");
  const second = new LocalStorageCoupleEngagementRepository(seed, () => storage, "couple-two");

  await first.save({ selectedPackageId: "essential-celebration", complaints: [] });

  assert.equal((await first.load()).selectedPackageId, "essential-celebration");
  assert.equal((await second.load()).selectedPackageId, null);
});

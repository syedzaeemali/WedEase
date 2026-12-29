import assert from "node:assert/strict";
import { test } from "node:test";
import { getProfileCompletion, getServiceCounts, type VendorServiceInput, type VendorWorkspaceState } from "../src/features/vendor/model.ts";
import {
  LocalStorageVendorWorkspaceRepository,
  VENDOR_WORKSPACE_STORAGE_KEY,
  VendorStorageError,
  type VendorWorkspaceRepository,
} from "../src/repositories/vendor/local-storage-vendor-repository.ts";
import { VendorValidationError, VendorWorkspaceService } from "../src/services/vendor/vendor-workspace-service.ts";

const seed: VendorWorkspaceState = {
  profile: { businessName: "Test Decor", category: "Decoration", city: "Lahore", phone: "", email: "", description: "Decor" },
  services: [
    { id: "stage", name: "Stage decor", description: "", price: 50000, unit: "per event", isActive: true },
    { id: "car", name: "Car decor", description: "", price: 10000, unit: "per event", isActive: false },
  ],
};
const newService: VendorServiceInput = { name: "  Lighting  ", description: "  Fairy lights  ", price: 20000, unit: "per event", isActive: true };
const validProfile = { ...seed.profile, phone: "+92 300 0000000", email: "vendor@example.com" };

class MemoryVendorRepository implements VendorWorkspaceRepository {
  value = structuredClone(seed);
  writes = 0;
  async load() { return structuredClone(this.value); }
  async save(state: VendorWorkspaceState) { this.value = structuredClone(state); this.writes += 1; }
}

function makeService() {
  const repository = new MemoryVendorRepository();
  const service = new VendorWorkspaceService(repository, () => "new-service", async () => {});
  return { repository, service };
}

test("vendor model counts services and measures profile completion", () => {
  assert.deepEqual(getServiceCounts(seed.services), { active: 1, hidden: 1 });
  assert.equal(getProfileCompletion(seed.profile), 67);
  assert.equal(getProfileCompletion(validProfile), 100);
});

test("vendor profile is trimmed and saved", async () => {
  const { repository, service } = makeService();
  const state = await service.updateProfile({ ...validProfile, businessName: "  New Name  " });
  assert.equal(state.profile.businessName, "New Name");
  assert.deepEqual(repository.value, state);
});

test("vendor profile rejects missing or invalid details without saving", async () => {
  const { repository, service } = makeService();
  await assert.rejects(service.updateProfile({ ...validProfile, businessName: " " }), /Business name is required/);
  await assert.rejects(service.updateProfile({ ...validProfile, phone: "call me" }), /valid phone/);
  await assert.rejects(service.updateProfile({ ...validProfile, email: "vendor@" }), /valid email/);
  assert.equal(repository.writes, 0);
});

test("vendor can add, edit, hide, and delete a service", async () => {
  const { service } = makeService();
  let state = await service.saveService(newService);
  assert.deepEqual(state.services[2], { ...newService, id: "new-service", name: "Lighting", description: "Fairy lights" });
  state = await service.saveService({ ...newService, name: "Lighting", price: 25000 }, "new-service");
  assert.equal(state.services.length, 3);
  assert.equal(state.services[2].price, 25000);
  state = await service.toggleService("new-service");
  assert.equal(state.services[2].isActive, false);
  state = await service.deleteService("new-service");
  assert.deepEqual(state.services, seed.services);
});

test("vendor service rejects bad prices, duplicate names, and unknown IDs without saving", async () => {
  const { repository, service } = makeService();
  for (const price of [0, -1, 10.5, Number.NaN]) {
    await assert.rejects(service.saveService({ ...newService, price }), VendorValidationError);
  }
  await assert.rejects(service.saveService({ ...newService, name: "STAGE DECOR" }), /already have a service/);
  await assert.rejects(service.saveService(newService, "missing"), /no longer exists/);
  await assert.rejects(service.toggleService("missing"), /no longer exists/);
  assert.equal(repository.writes, 0);
});

test("vendor repository loads its seed, persists changes, and reports bad data", async () => {
  const values = new Map<string, string>();
  const repository = new LocalStorageVendorWorkspaceRepository(seed, () => ({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  }));
  assert.deepEqual(await repository.load(), seed);
  const changed = { ...seed, services: [] };
  await repository.save(changed);
  assert.deepEqual(await repository.load(), changed);
  for (const bad of ["{invalid", "null", '{"profile":{},"services":[]}']) {
    values.set(VENDOR_WORKSPACE_STORAGE_KEY, bad);
    await assert.rejects(repository.load(), VendorStorageError);
  }
});

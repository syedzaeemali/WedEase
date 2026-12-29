import assert from "node:assert/strict";
import { test } from "node:test";
import { isBooking } from "../src/features/booking/model.ts";
import { isPricingPackage, isVendorProfile, isVendorService, type PricingPackageInput, type VendorServiceInput } from "../src/features/vendor/model.ts";
import { AccessDeniedError } from "../src/services/auth/access-policy.ts";
import { PackageService } from "../src/services/vendor/package-service.ts";
import { ServiceCatalogService } from "../src/services/vendor/service-catalog-service.ts";
import { VendorProfileService } from "../src/services/vendor/vendor-profile-service.ts";
import { ayesha, makeRepositories, readSeed, sequence, wildflower } from "./helpers.mts";

const service: VendorServiceInput = { name: " Aisle decor ", category: "Decoration", description: "", startingPrice: 50000, unit: "per event", available: true };
const packageInput: PricingPackageInput = { serviceId: "service-wildflower-stage", name: "Deluxe", description: "", price: 500000, features: ["Backdrop", " "], duration: "1 event" };

function make() {
  const repositories = makeRepositories();
  return {
    repositories,
    profile: new VendorProfileService(wildflower, repositories.vendors),
    services: new ServiceCatalogService(wildflower, { ...repositories, createId: sequence("new") }),
    packages: new PackageService(wildflower, { ...repositories, createId: sequence("new") }),
  };
}

test("marketplace demo data matches the shared types and links to real vendors", () => {
  const vendors = readSeed<{ id: string }>("marketplace/vendors.json");
  assert.ok(vendors.every(isVendorProfile));
  assert.ok(readSeed<unknown>("marketplace/services.json").every((item) => isVendorService(item) && vendors.some((vendor) => vendor.id === item.vendorId)));
  assert.ok(readSeed<unknown>("marketplace/packages.json").every(isPricingPackage));
  assert.ok(readSeed<unknown>("marketplace/bookings.json").every(isBooking));
});

test("vendor saves a valid profile but cannot change the ID or listing status", async () => {
  const { profile, repositories } = make();
  const current = await profile.getProfile();
  const sneaky = { ...current, businessName: " Wildflower ", id: "noor-catering", status: "inactive" as const };
  await profile.updateProfile(sneaky);
  const saved = await repositories.vendors.getById("wildflower-decor");
  assert.equal(saved?.businessName, "Wildflower");
  assert.equal(saved?.status, "active");
  await assert.rejects(profile.updateProfile({ ...current, businessName: " " }), /Business name is required/);
  await assert.rejects(profile.updateProfile({ ...current, email: "wrong" }), /valid email/);
  await assert.rejects(profile.updateProfile({ ...current, phone: "12" }), /valid phone/);
});

test("vendor services support create, edit, availability and delete with validation", async () => {
  const { services } = make();
  await services.create(service);
  let created = (await services.list()).find((item) => item.id === "service-new-1");
  assert.equal(created?.name, "Aisle decor");
  assert.equal(created?.vendorId, "wildflower-decor");
  await services.update("service-new-1", { ...service, name: "Aisle flowers" });
  await services.toggleAvailability("service-new-1");
  created = (await services.list()).find((item) => item.id === "service-new-1");
  assert.equal(created?.name, "Aisle flowers");
  assert.equal(created?.available, false);
  await services.delete("service-new-1");
  assert.equal((await services.list()).length, 3);

  await assert.rejects(services.create({ ...service, name: "stage DECOR" }), /already have a service/);
  await assert.rejects(services.create({ ...service, startingPrice: 0 }), /whole number/);
  await assert.rejects(services.create({ ...service, startingPrice: 10.5 }), /whole number/);
});

test("a service with packages or open bookings cannot be deleted", async () => {
  const { services } = make();
  await assert.rejects(services.delete("service-wildflower-stage"), /packages first/);
  await assert.rejects(services.delete("service-wildflower-tables"), /open bookings/);
});

test("vendor packages are validated and linked to the vendor's own service", async () => {
  const { packages } = make();
  await packages.create(packageInput);
  const created = (await packages.list()).find((item) => item.id === "package-new-1");
  assert.deepEqual(created?.features, ["Backdrop"]);
  await packages.update("package-new-1", { ...packageInput, price: 0 });
  await packages.delete("package-new-1");
  assert.equal((await packages.list()).length, 3);

  await assert.rejects(packages.create({ ...packageInput, serviceId: "service-noor-dinner" }), /your own services/);
  await assert.rejects(packages.create({ ...packageInput, price: -1 }), /whole number/);
  await assert.rejects(packages.create({ ...packageInput, features: [" "] }), /at least one/);
  await assert.rejects(packages.create({ ...packageInput, name: "basic" }), /already has a package/);
});

test("a vendor cannot read or change another vendor's records", async () => {
  const { services, packages, repositories } = make();
  assert.ok((await services.list()).every((item) => item.vendorId === "wildflower-decor"));
  await assert.rejects(services.update("service-noor-dinner", service), AccessDeniedError);
  await assert.rejects(services.delete("service-noor-dinner"), AccessDeniedError);
  await assert.rejects(services.toggleAvailability("service-noor-dinner"), AccessDeniedError);
  await assert.rejects(packages.delete("package-noor-classic"), AccessDeniedError);
  assert.throws(() => new VendorProfileService(ayesha, repositories.vendors), AccessDeniedError);
});

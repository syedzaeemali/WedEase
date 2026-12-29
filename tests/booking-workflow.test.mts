import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingStatuses, type Booking, type BookingParty, type BookingRequestInput } from "../src/features/booking/model.ts";
import { AccessDeniedError } from "../src/services/auth/access-policy.ts";
import { BookingFactory } from "../src/services/booking/booking-factory.ts";
import { canTransition, type BookingAction } from "../src/services/booking/booking-lifecycle.ts";
import { BookingRequestService } from "../src/services/couple/booking-request-service.ts";
import { VendorDirectoryService } from "../src/services/couple/vendor-directory-service.ts";
import { VendorPricingStrategyRegistry } from "../src/services/couple/vendor-pricing-strategy.ts";
import { VendorBookingService } from "../src/services/vendor/vendor-booking-service.ts";
import { ayesha, fixedNow, hina, makeRepositories, noor, readSeed, sana, sequence, wildflower } from "./helpers.mts";

const request: BookingRequestInput = { vendorId: "wildflower-decor", serviceId: "service-wildflower-stage", packageId: "package-stage-premium", eventDate: "2027-06-01", quantity: 1 };

function make() {
  const repositories = makeRepositories();
  const pricing = new VendorPricingStrategyRegistry();
  const createId = sequence("new");
  const couple = (identity: typeof ayesha) => new BookingRequestService(identity, {
    ...repositories, pricing, now: fixedNow, factory: new BookingFactory(createId, () => "2027-01-01T07:00:00.000Z"),
  });
  return {
    repositories, couple,
    directory: new VendorDirectoryService(repositories, pricing),
    vendor: new VendorBookingService(wildflower, repositories.bookings, fixedNow),
    otherVendor: new VendorBookingService(noor, repositories.bookings, fixedNow),
  };
}

test("couple request reaches the vendor, and the vendor's decision reaches the couple", async () => {
  const { couple, vendor } = make();
  await couple(ayesha).request(request);
  const received = (await vendor.list()).find((item) => item.id === "booking-new-1");
  assert.equal(received?.status, "pending");
  assert.equal(received?.totalPrice, 450000);
  assert.equal(received?.packageName, "Premium");
  await vendor.changeStatus("booking-new-1", "accept");
  const updated = (await couple(ayesha).list()).find((item) => item.id === "booking-new-1");
  assert.equal(updated?.status, "confirmed");
  assert.equal(updated?.updatedAt, fixedNow().toISOString());
});

test("the agreed price stays the same after the vendor edits or deletes the package", async () => {
  const { couple, repositories } = make();
  await couple(ayesha).request(request);
  const item = await repositories.packages.getById("package-stage-premium");
  await repositories.packages.save({ ...item!, price: 1 });
  await repositories.packages.delete("package-stage-premium");
  const booking = (await couple(ayesha).list()).find((entry) => entry.id === "booking-new-1");
  assert.equal(booking?.totalPrice, 450000);
  assert.equal(booking?.packageName, "Premium");
});

test("each pricing strategy calculates its own total", async () => {
  const { couple } = make();
  const service = couple(hina);
  await service.request({ vendorId: "noor-catering", serviceId: "service-noor-dinner", packageId: null, eventDate: "2027-06-01", quantity: 120 });
  await service.request({ vendorId: "frame-and-vows", serviceId: "service-frame-photo", packageId: null, eventDate: "2027-06-01", quantity: 5 });
  await service.request({ ...request, packageId: null, quantity: 99 });
  const totals = Object.fromEntries((await service.list()).map((item) => [item.serviceId, [item.quantity, item.totalPrice]]));
  assert.deepEqual(totals["service-noor-dinner"], [120, 300000]);
  assert.deepEqual(totals["service-frame-photo"], [5, 90000]);
  const flat = (await service.list()).find((item) => item.serviceId === "service-wildflower-stage" && item.status === "pending");
  assert.deepEqual([flat?.quantity, flat?.totalPrice], [1, 220000]);
});

test("invalid booking requests are blocked", async () => {
  const { couple, repositories } = make();
  const service = couple(ayesha);
  await assert.rejects(service.request({ ...request, eventDate: "" }), /valid date/);
  await assert.rejects(service.request({ ...request, eventDate: "2026-12-31" }), /not passed/);
  await assert.rejects(service.request({ ...request, quantity: 0 }), /whole number/);
  await assert.rejects(service.request({ ...request, serviceId: "service-noor-dinner" }), /not available/);
  await assert.rejects(service.request({ ...request, packageId: "package-noor-classic" }), /no longer available/);
  await assert.rejects(service.request({ ...request, serviceId: "service-wildflower-car", packageId: null }), /not available/);
  await service.request(request);
  await assert.rejects(service.request(request), /already have a pending request/);
  const vendor = await repositories.vendors.getById("wildflower-decor");
  await repositories.vendors.save({ ...vendor!, status: "inactive" });
  await assert.rejects(service.request({ ...request, eventDate: "2027-06-02" }), /not available/);
});

test("a service cannot be confirmed twice for the same date", async () => {
  const { couple, vendor } = make();
  await couple(ayesha).request(request);
  await couple(hina).request(request);
  await vendor.changeStatus("booking-new-1", "accept");
  await assert.rejects(vendor.changeStatus("booking-new-2", "accept"), /already has a confirmed booking/);
  await assert.rejects(couple(hina).request(request), /already booked/);
});

test("only the documented status changes are allowed for each party", () => {
  const booking = readSeed<Booking>("marketplace/bookings.json")[0];
  const allowed: string[] = [];
  for (const party of ["couple", "vendor"] as BookingParty[]) {
    for (const status of bookingStatuses) {
      for (const action of ["accept", "reject", "complete", "cancel"] as BookingAction[]) {
        if (canTransition({ ...booking, status, eventDate: "2027-01-01" }, action, party, "2027-01-01")) allowed.push(`${party}:${status}:${action}`);
      }
    }
  }
  assert.deepEqual(allowed, [
    "couple:pending:cancel", "couple:confirmed:cancel",
    "vendor:pending:accept", "vendor:pending:reject", "vendor:confirmed:complete", "vendor:confirmed:cancel",
  ]);
});

test("rejecting needs a reason and completing waits for the event date", async () => {
  const { couple, vendor } = make();
  await assert.rejects(vendor.changeStatus("booking-demo-1", "reject", " "), /reason/);
  await vendor.changeStatus("booking-demo-1", "reject", "Fully booked");
  const rejected = (await couple(ayesha).list()).find((item) => item.id === "booking-demo-1");
  assert.equal(rejected?.statusReason, "Fully booked");
  await vendor.changeStatus("booking-demo-2", "complete");
  await couple(ayesha).request(request);
  await vendor.changeStatus("booking-new-1", "accept");
  await assert.rejects(vendor.changeStatus("booking-new-1", "complete"), /on or after its event date/);
});

test("bookings are visible and changeable only by their own couple and vendor", async () => {
  const { couple, otherVendor, repositories } = make();
  assert.ok((await couple(ayesha).list()).every((item) => item.coupleId === ayesha.id));
  assert.deepEqual(await otherVendor.list(), []);
  await assert.rejects(couple(hina).cancel("booking-demo-1"), AccessDeniedError);
  await assert.rejects(otherVendor.changeStatus("booking-demo-1", "accept"), AccessDeniedError);
  assert.throws(() => couple(sana), AccessDeniedError);
  await couple(ayesha).cancel("booking-demo-1");
  const cancelled = await repositories.bookings.getById("booking-demo-1");
  assert.equal(cancelled?.status, "cancelled");
  assert.equal(cancelled?.cancelledBy, "couple");
});

test("directory uses live vendor records, working filters and public fields only", async () => {
  const { directory, repositories } = make();
  const filters = { query: "", category: "All" as const, city: "All", eventDate: "", guestCount: 100, hours: 4, maxPrice: null };
  assert.equal((await directory.search(filters)).length, 7);
  assert.deepEqual((await directory.search({ ...filters, category: "Catering", city: "Lahore" })).map((item) => item.vendor.id), ["noor-catering"]);
  assert.deepEqual((await directory.search({ ...filters, query: "qawwali" })).map((item) => item.vendor.id), ["sufi-sounds"]);
  assert.ok((await directory.search({ ...filters, maxPrice: 100000 })).every((item) => item.estimatedPrice <= 100000));
  const booked = await directory.search({ ...filters, query: "garden marquee", eventDate: "2027-04-27" });
  assert.equal(booked[0].isAvailable, false);

  const details = await directory.getDetails("wildflower-decor");
  assert.deepEqual(Object.keys(details.vendor).sort(), ["businessName", "category", "city", "description", "id"]);
  assert.ok(details.offers.every((offer) => offer.service.available));

  const vendor = await repositories.vendors.getById("wildflower-decor");
  await repositories.vendors.save({ ...vendor!, status: "inactive" });
  assert.equal((await directory.search(filters)).length, 6);
  await assert.rejects(directory.getDetails("wildflower-decor"), /not available/);
});

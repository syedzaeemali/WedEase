import assert from "node:assert/strict";
import test from "node:test";
import { admin, ayesha, createWorld, hina, noor, request, seed, wildflower } from "./support.mts";
import { isUser } from "../src/domain/auth.ts";
import { isBooking, isInstalment, isPayment, isQuotation } from "../src/domain/booking.ts";
import { isComplaint, isNotification } from "../src/domain/platform.ts";
import { isBlockedDate, isBundle, isCategory, isPricingPackage, isVendorProfile, isVendorService } from "../src/domain/vendor.ts";
import { isBudgetCategory, isExpense, isGuest, isNote, isTask, isWedding, isWeddingEvent, isWeddingTable } from "../src/domain/wedding.ts";
import { Pbkdf2PasswordHasher } from "../src/services/auth/password-hasher.ts";
import { EventBus } from "../src/services/events/event-bus.ts";

const vendorForm = { email: "new@example.com", password: "long-enough", businessName: "New Studio", ownerName: "Owner", phone: "+92 300 1234567", category: "Photography", city: "Lahore", description: "" };

test("every seed record passes the check that saved data must pass", () => {
  const checks: [string, (value: unknown) => boolean][] = [
    ["users", isUser], ["bookings", isBooking], ["quotations", isQuotation], ["payment_schedules", isInstalment], ["payments", isPayment], ["complaints", isComplaint],
    ["notifications", isNotification], ["availability", isBlockedDate], ["bundles", isBundle], ["categories", isCategory], ["packages", isPricingPackage], ["vendors", isVendorProfile],
    ["services", isVendorService], ["budget", isBudgetCategory], ["expenses", isExpense], ["guests", isGuest], ["notes", isNote], ["tasks", isTask], ["weddings", isWedding], ["events", isWeddingEvent], ["tables", isWeddingTable],
  ];
  for (const [name, isValid] of checks) for (const record of seed(name)) assert.ok(isValid(record), `${name}: ${record.id}`);
});

test("a new couple can sign in at once and has a wedding and budget of their own", async () => {
  const world = createWorld();
  await world.registration.registerCouple({ name: "Zoya & Saad", email: "zoya@example.com", password: "long-enough" });
  const identity = await world.auth.signIn("zoya@example.com", "long-enough");
  const wedding = await world.couple(identity).wedding.get();
  assert.ok((await world.couple(identity).budget.get(wedding.id)).summary.lines.length > 0);
  await assert.rejects(world.registration.registerCouple({ name: "X", email: "ZOYA@example.com", password: "long-enough" }), /already exists/);
});

test("a vendor can sign in and be found only after an admin approves", async () => {
  const world = createWorld();
  await world.registration.registerVendor(vendorForm);
  await assert.rejects(world.auth.signIn(vendorForm.email, vendorForm.password), /waiting for an admin/);
  const { accounts } = world.admin();
  const { id } = (await accounts.listVendors()).at(-1)!;
  await assert.rejects(accounts.setVendorStatus(id, "approved"), /cannot change from "registered"/);
  await accounts.setVendorStatus(id, "under review");
  await accounts.setVendorStatus(id, "approved");
  assert.equal((await world.auth.signIn(vendorForm.email, vendorForm.password)).vendorId, id);
});

test("suspending a vendor hides the listing, stops bookings and ends the session together", async () => {
  const world = createWorld();
  await world.auth.signIn(wildflower.email, "password");
  const { accounts } = world.admin();
  await assert.rejects(accounts.setVendorStatus("wildflower-decor", "suspended"), /reason/);
  await accounts.setVendorStatus("wildflower-decor", "suspended", "Repeated complaints");
  assert.equal(await world.auth.getCurrentIdentity(), null);
  await assert.rejects(world.couple().directory.getDetails("wildflower-decor"), /no longer exists/);
  await assert.rejects(accounts.setActive("user-wildflower", false), /Vendors page/);
});

test("an admin cannot lock themselves out, and accounts with open bookings stay", async () => {
  const world = createWorld();
  const { accounts } = world.admin();
  await assert.rejects(accounts.setActive(admin.id, false), /your own account/);
  await assert.rejects(accounts.remove(ayesha.id), /open bookings/);
  await world.vendor().bookings.complete("booking-demo-2");
  await accounts.remove(hina.id);
  assert.equal((await accounts.listAccounts()).some((item) => item.id === hina.id), false);
});

test("a complaint moves Open, In Review, Resolved and everyone sees the same record", async () => {
  const world = createWorld();
  const { complaints } = world.admin();
  await assert.rejects(complaints.resolve("complaint-demo-1", "Done"), /cannot change from "Open"/);
  await world.vendor().complaints.reply("complaint-demo-1", "Our van broke down. We are sorry.");
  await complaints.startReview("complaint-demo-1");
  await complaints.resolve("complaint-demo-1", "The vendor will refund 10%.");
  const [seen] = await world.couple(hina).complaints.list();
  assert.equal(seen.status, "Resolved");
  assert.equal(seen.adminResponse, "The vendor will refund 10%.");
  await assert.rejects(world.vendor(noor).complaints.reply("complaint-demo-1", "Hi"), /permission/);
  assert.equal((await world.admin().reports.listAudit()).length, 2);
});

test("categories with listings are hidden, not deleted", async () => {
  const { categories } = createWorld().admin();
  await assert.rejects(categories.delete("category-catering"), /Hide it instead/);
  await categories.add("Transport");
  await assert.rejects(categories.add("transport"), /already exists/);
  await categories.setActive("category-catering", false);
});

test("an admin can hide one listing, and the vendor cannot bring it back", async () => {
  const world = createWorld();
  await world.admin().categories.setListingHidden("service-wildflower-stage", true);
  const { catalog } = world.vendor();
  const service = (await catalog.listServices()).find((item) => item.id === "service-wildflower-stage")!;
  await catalog.saveService({ ...service, available: true }, service.id);
  const details = await world.couple().directory.getDetails("wildflower-decor");
  assert.deepEqual(details.offers.map((offer) => offer.service.id), ["service-wildflower-tables"]);
  await assert.rejects(world.couple().bookings.request(request()), /not available/);
});

test("a vendor's rule change is in the audit log", async () => {
  const world = createWorld();
  await world.vendor().profile.updateTerms({ ...(await world.vendor().profile.getProfile()), taxPercent: 10 });
  assert.match((await world.admin().reports.listAudit())[0].action, /rules changed/);
});

test("reports add up to the money received", async () => {
  const { reports } = createWorld().admin();
  const summary = await reports.getSummary();
  const report = await reports.getReport({ from: "", to: "" });
  assert.equal(report.revenueByCategory.reduce((sum, row) => sum + row.value, 0), summary.revenue);
  assert.equal(report.topVendors[0].name, "Garden Marquee");
  await assert.rejects(reports.getReport({ from: "2027-02-01", to: "2027-01-01" }), /before the end/);
});

test("vendor calendar: a booked day cannot be blocked, and a blocked day opens again", async () => {
  const world = createWorld();
  const { profile } = world.vendor();
  await profile.blockDate("2027-05-01", "Holiday");
  await assert.rejects(profile.blockDate("2027-05-01", ""), /already blocked/);
  const day = (await profile.getCalendar()).find((item) => item.date === "2027-05-01")!;
  await profile.unblockDate(day.blockedId!);
  await assert.rejects(profile.blockDate("2026-12-15", ""), /has not passed/);
  await assert.rejects(profile.updateTerms({ ...(await profile.getProfile()), refundTiers: [{ daysBefore: 60, refundPercent: 20 }, { daysBefore: 10, refundPercent: 90 }] }), /more money/);
});

test("services cannot be free, and packages protect their service", async () => {
  const { catalog } = createWorld().vendor();
  const service = (await catalog.listServices())[0];
  await assert.rejects(catalog.saveService({ ...service, startingPrice: 0 }, service.id), /1 or more/);
  await assert.rejects(catalog.deleteService("service-wildflower-stage"), /packages first/);
});

test("Observer: handlers run in order and a publisher needs no handler", async () => {
  const bus = new EventBus();
  const seen: string[] = [];
  bus.on("guests.changed", async ({ weddingId }) => { seen.push(`first ${weddingId}`); });
  bus.on("guests.changed", async () => { seen.push("second"); });
  await bus.publish({ type: "guests.changed", weddingId: "w" });
  await bus.publish({ type: "admin.acted", actorName: "a", action: "b", targetName: "c" });
  assert.deepEqual(seen, ["first w", "second"]);
});

test("demo passwords match their saved hashes", async () => {
  const hasher = new Pbkdf2PasswordHasher();
  for (const credential of seed("credentials")) assert.ok(await hasher.verify("WedEase-demo-1", credential), credential.id);
  const created = await hasher.create("x", "another-password");
  assert.ok(await hasher.verify("another-password", created));
  assert.equal(await hasher.verify("wrong", created), false);
});

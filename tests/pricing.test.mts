import assert from "node:assert/strict";
import test from "node:test";
import { createWorld, seed } from "./support.mts";
import { buildBundle } from "../src/services/pricing/bundle-price.ts";
import { BasePrice, ExtraCharge, PercentChange } from "../src/services/pricing/price.ts";
import { PriceCalculator } from "../src/services/pricing/price-calculator.ts";
import { quantityStrategies } from "../src/services/pricing/quantity-strategy.ts";
import { FullRefund, TieredRefund } from "../src/services/pricing/refund-strategy.ts";

const noTerms = { peakMonths: [], peakSurchargePercent: 0, taxPercent: 0 };

test("Strategy: each pricing unit has its own quantity, and a new one is only a new entry", () => {
  const service = (unit: string) => ({ ...seed("services")[0], unit, startingPrice: 100 });
  const context = { guests: 50, hours: 4 };
  const prices = new PriceCalculator();
  assert.deepEqual(["per event", "per guest", "per hour"].map((unit) => prices.estimate(service(unit), null, noTerms, "2027-05-01", context).total), [100, 5000, 400]);
  const extended = new PriceCalculator([...quantityStrategies, { unit: "per table" as never, getQuantity: ({ guests }) => Math.ceil(guests / 10) }]);
  assert.equal(extended.estimate(service("per table"), null, noTerms, "2027-05-01", context).total, 500);
  assert.throws(() => prices.estimate(service("per table"), null, noTerms, "2027-05-01", context), /No pricing rule/);
});

test("Decorator: price = base + extras + surcharge - discount + tax, with a line for each", () => {
  const terms = { peakMonths: [12], peakSurchargePercent: 10, taxPercent: 16 };
  const price = new PriceCalculator().build("Dinner", 100_000, [{ label: "Dessert", amount: 20_000 }], terms, "2027-12-05", 5);
  assert.deepEqual(price.lines.map((line) => line.amount), [100_000, 20_000, 12_000, -6_600, 20_064]);
  assert.equal(price.total, price.lines.reduce((sum, line) => sum + line.amount, 0));
  assert.equal(new PriceCalculator().build("Dinner", 100_000, [], terms, "2027-06-05", 0).total, 116_000, "no surcharge outside the peak months");
});

test("Decorator: wrapping order changes the result", () => {
  const base = new BasePrice("Base", 1000);
  const taxLast = new PercentChange(new ExtraCharge(base, { label: "Extra", amount: 100 }), "Tax", 10);
  const taxFirst = new ExtraCharge(new PercentChange(base, "Tax", 10), { label: "Extra", amount: 100 });
  assert.deepEqual([taxLast.total(), taxFirst.total()], [1210, 1200]);
});

test("Composite: a bundle inside a bundle gets both discounts, and a loop is refused", () => {
  const service = (serviceId: string) => ({ kind: "service" as const, serviceId });
  const small = { id: "small", name: "Small", tagline: "", discountPercent: 10, items: [service("a")] };
  const big = { id: "big", name: "Big", tagline: "", discountPercent: 50, items: [service("b"), { kind: "bundle" as const, bundleId: "small" }] };
  const part = buildBundle(big, [small, big], () => 1000);
  assert.equal(part.getPrice(), 950);
  assert.deepEqual(part.getServices().map((leaf) => leaf.discountPercent), [50, 55]);
  const loop = { ...small, items: [{ kind: "bundle" as const, bundleId: "small" }] };
  assert.throws(() => buildBundle(loop, [loop], () => 1), /contains itself/);
});

test("Refund strategies: tiers by days left, or everything", () => {
  const tiers = new TieredRefund([{ daysBefore: 30, refundPercent: 50 }, { daysBefore: 60, refundPercent: 100 }]);
  assert.deepEqual(["2027-03-02", "2027-03-01", "2027-01-31", "2027-01-30"].map((date) => tiers.getPercent("2027-01-01", date)), [100, 50, 50, 0]);
  assert.equal(new FullRefund().getPercent(), 100);
});

test("the vendor search price and the booking price come from the same calculation", async () => {
  const world = createWorld();
  const [listing] = await world.couple().directory.search({ query: "noor", category: "All", city: "All", eventDate: "2027-05-10", guestCount: 100, hours: 4, maxPrice: null });
  const estimate = await world.couple().bookings.estimate({ vendorId: "noor-catering", serviceId: "service-noor-dinner", packageId: null, eventId: null, eventDate: "2027-05-10", quantity: 100, followsGuests: false, notes: "", acceptOverBudget: false });
  assert.equal(listing.estimatedPrice, estimate.total);
});

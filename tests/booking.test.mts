import assert from "node:assert/strict";
import test from "node:test";
import { ayesha, createWorld, hina, noor, quote, request, wildflower } from "./support.mts";
import { nextStatus } from "../src/services/booking/booking-state.ts";
import { OverBudgetError } from "../src/services/booking/booking-checks.ts";

type World = ReturnType<typeof createWorld>;
const latest = async (world: World, coupleId = ayesha.id) => (await world.deps.bookings.list()).filter((item) => item.coupleId === coupleId).at(-1)!;
const status = async (world: World, id: string) => (await world.deps.bookings.getById(id))!.status;

/** Takes a new request to "accepted" and returns its ID. */
async function agree(world: World, changes = {}, couple = ayesha) {
  await world.couple(couple).bookings.request(request(changes));
  const booking = await latest(world, couple.id);
  await world.vendor().bookings.sendQuotation(booking.id, quote());
  await world.couple(couple).bookings.acceptQuotation(booking.id);
  return booking.id;
}

test("a booking goes from request to completed, with payments on the way", async () => {
  const world = createWorld();
  const id = await agree(world);
  assert.equal(await status(world, id), "accepted");
  const plan = (await world.deps.instalments.list()).filter((item) => item.bookingId === id);
  assert.equal(plan.length, 3);
  assert.equal(plan.reduce((sum, item) => sum + item.amount, 0), (await world.deps.bookings.getById(id))!.totalPrice);
  await assert.rejects(world.couple().bookings.pay(plan[1].id), /deposit first/);
  await world.couple().bookings.pay(plan[0].id);
  assert.equal(await status(world, id), "deposit paid");
  await world.vendor().bookings.confirm(id);
  await assert.rejects(world.vendor().bookings.complete(id), /on or after its event date/);
  await world.advance(140);
  await world.vendor().bookings.complete(id);
  assert.equal(await status(world, id), "completed");
  await world.couple().reviews.add(id, 5, "Lovely stage.");
  await assert.rejects(world.couple().reviews.add(id, 4, ""), /already reviewed/);
  assert.equal((await world.couple().directory.getDetails("wildflower-decor")).rating, 5);
});

test("State: every status refuses actions it does not list", async () => {
  const booking = (await createWorld().deps.bookings.list())[0];
  const couple = { party: "couple" as const, today: "2027-01-01" };
  assert.throws(() => nextStatus({ ...booking, status: "requested" }, "accept", couple), /cannot accept/);
  assert.throws(() => nextStatus({ ...booking, status: "completed" }, "cancel", couple), /cannot cancel/);
  assert.throws(() => nextStatus({ ...booking, status: "confirmed" }, "cancel", { party: "vendor", today: "2027-01-01" }), /reason/);
  assert.throws(() => nextStatus({ ...booking, status: "quoted", eventDate: "2026-12-01" }, "accept", couple), /date has passed/);
});

test("two couples cannot hold one vendor on one date, even for different services", async () => {
  const world = createWorld();
  await world.couple(hina).bookings.request(request({ serviceId: "service-wildflower-tables", quantity: 50 }));
  const rival = await latest(world, hina.id);
  await agree(world);
  assert.equal(await status(world, rival.id), "declined", "the waiting rival request is closed");
  assert.match((await world.couple(hina).notices.list())[0].text, /another couple/);
  await assert.rejects(world.couple(hina).bookings.request(request({ serviceId: "service-wildflower-tables", quantity: 50 })), /already booked by another couple/);
});

test("accepting checks the date again, so the second of two quotations loses", async () => {
  const world = createWorld();
  await agree(world);
  const other = { ...(await latest(world)), id: "late", coupleId: hina.id, status: "quoted" as const };
  await world.deps.bookings.save(other);
  await world.deps.quotations.save({ ...(await world.deps.quotations.list()).at(-1)!, id: "q-late", bookingId: "late", status: "sent" });
  await assert.rejects(world.couple(hina).bookings.acceptQuotation("late"), /already booked by another couple/);
});

test("Chain of Responsibility: the first failing rule answers", async () => {
  const world = createWorld();
  const { bookings } = world.couple();
  await assert.rejects(bookings.request(request({ vendorId: "petals-lights" })), /not taking bookings/);
  await assert.rejects(bookings.request(request({ eventDate: "2026-12-31" })), /has not passed/);
  await assert.rejects(bookings.request(request({ eventDate: "2027-02-14" })), /not working/);
  await assert.rejects(bookings.request(request({ serviceId: "service-wildflower-tables", quantity: 900 })), /at most 350/);
  await assert.rejects(bookings.request(request({ serviceId: "service-wildflower-tables", quantity: 340, eventDate: "2027-05-11", acceptOverBudget: false })).then(async () => {
    await world.couple().budget.setCategory("wedding-ayesha", "Decoration", 1000);
    await bookings.request(request({ acceptOverBudget: false }));
  }), (error) => error instanceof OverBudgetError);
  await bookings.request(request({ acceptOverBudget: true }));
});

test("a counter-offer returns the booking to the vendor, who can quote again", async () => {
  const world = createWorld();
  await world.couple().bookings.counterOffer("booking-demo-5", 320_000, "Can you match this?");
  assert.equal(await status(world, "booking-demo-5"), "requested");
  const file = (await world.vendor(noor).bookings.list()).find((item) => item.booking.id === "booking-demo-5")!;
  assert.equal(file.quotation!.status, "countered");
  assert.equal(file.quotation!.counterAmount, 320_000);
  await world.vendor(noor).bookings.sendQuotation("booking-demo-5", quote({ baseAmount: 280_000 }));
  assert.equal(await status(world, "booking-demo-5"), "quoted");
});

test("an expired quotation cannot be accepted and the vendor may send another", async () => {
  const world = createWorld();
  await world.advance(60);
  assert.equal(await status(world, "booking-demo-5"), "requested");
  await assert.rejects(world.couple().bookings.acceptQuotation("booking-demo-5"), /quotation no longer exists/);
  await world.vendor(noor).bookings.sendQuotation("booking-demo-5", quote());
});

test("an overdue payment is flagged once and both sides are told", async () => {
  const world = createWorld();
  await world.advance(50);
  await world.rules.run();
  const late = (await world.deps.instalments.list()).filter((item) => item.status === "overdue");
  assert.deepEqual(late.map((item) => item.id), ["instalment-2"]);
  const notices = (await world.deps.notifications.list()).filter((item) => item.text.includes("overdue"));
  assert.deepEqual(notices.map((item) => item.userId).sort(), [ayesha.id, "user-garden"].sort());
  await world.couple().bookings.pay("instalment-2");
});

test("a payment reminder comes once, before the due date", async () => {
  const world = createWorld();
  await world.advance(42);
  await world.advance(1);
  const reminders = (await world.couple().notices.list()).filter((item) => item.text.startsWith("Reminder: Second payment"));
  assert.equal(reminders.length, 1);
  assert.equal((await world.deps.instalments.getById("instalment-2"))!.status, "scheduled");
});

test("a couple's refund follows the vendor's tiers and a vendor always returns everything", async () => {
  const world = createWorld();
  assert.deepEqual(await world.couple().bookings.previewRefund("booking-demo-4"), { percent: 100, paid: 101_500, amount: 101_500 });
  await world.advance(80);
  assert.equal((await world.couple().bookings.previewRefund("booking-demo-4")).percent, 50);
  await world.couple().bookings.cancel("booking-demo-4", "");
  const file = (await world.couple().bookings.list()).find((item) => item.booking.id === "booking-demo-4")!;
  assert.equal(file.paid, 50_750);
  assert.equal(file.instalments.some((item) => item.status === "scheduled"), false);
  const cost = await world.deps.expenses.getById("expense-booking-demo-4");
  assert.equal(cost!.amount, 50_750, "only the money that was kept stays in the budget");

  const other = createWorld();
  const id = await agree(other);
  const deposit = (await other.deps.instalments.list()).find((item) => item.bookingId === id && item.kind === "deposit")!;
  await other.couple().bookings.pay(deposit.id);
  await other.advance(125);
  await assert.rejects(other.vendor().bookings.cancel(id, " "), /reason/);
  await other.vendor().bookings.cancel(id, "Staff illness");
  assert.equal((await other.couple().bookings.list()).find((item) => item.booking.id === id)!.paid, 0);
});

test("an agreed booking appears in the budget with the agreed price", async () => {
  const world = createWorld();
  await world.couple().bookings.acceptQuotation("booking-demo-5");
  const { summary } = await world.couple().budget.get("wedding-ayesha");
  assert.equal(summary.lines.find((line) => line.category === "Catering")!.spent, 363_660);
  await assert.rejects(world.couple().budget.deleteExpense("expense-booking-demo-5"), /belongs to a booking/);
});

test("a request that follows the guest list is priced again when guests change", async () => {
  const world = createWorld();
  await world.couple().bookings.request(request({ vendorId: "zayka-caterers", serviceId: "service-zayka-buffet", eventId: "event-wedding", eventDate: "2027-04-27", followsGuests: true }));
  const before = await latest(world);
  assert.equal(before.quantity, 7);
  await world.couple().guests.save("wedding-ayesha", { name: "New guest", status: "Confirmed", attendance: [{ eventId: "event-wedding", meal: "halal", tableNumber: null }] });
  const after = (await world.deps.bookings.getById(before.id))!;
  assert.equal(after.quantity, 8);
  assert.ok(after.totalPrice > before.totalPrice);
});

test("nobody can touch another person's booking", async () => {
  const world = createWorld();
  await assert.rejects(world.couple(hina).bookings.cancel("booking-demo-1", ""), /permission/);
  await assert.rejects(world.vendor(noor).bookings.decline("booking-demo-1", "No"), /permission/);
  await assert.rejects(world.couple(hina).messages.list("booking-demo-1"), /permission/);
  assert.throws(() => world.couple(wildflower), /permission/);
});

test("a message reaches the other side of the booking", async () => {
  const world = createWorld();
  await world.couple().messages.send("booking-demo-1", "Is the marigold arch possible?");
  assert.equal((await world.vendor().messages.list("booking-demo-1"))[0].text, "Is the marigold arch possible?");
  assert.match((await world.vendor().notices.list())[0].text, /New message/);
});

test("choosing a nested bundle sends one discounted request to each vendor", async () => {
  const world = createWorld();
  const choice = { eventId: null, eventDate: "2027-06-05", guests: 100, hours: 4, acceptOverBudget: true };
  const grand = (await world.couple().bundles.list(choice)).find((item) => item.id === "bundle-grand")!;
  assert.equal(grand.services.length, 5);
  assert.ok(grand.bundlePrice < grand.listPrice);
  const result = await world.couple().bundles.choose("bundle-grand", choice);
  assert.equal(result.sent.length, 5, result.failed.join());
  const sent = (await world.deps.bookings.list()).filter((item) => item.bundleName === "Grand Wedding");
  assert.ok(Math.abs(sent.reduce((sum, item) => sum + item.totalPrice, 0) - grand.bundlePrice) < 500);
});

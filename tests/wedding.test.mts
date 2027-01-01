import assert from "node:assert/strict";
import test from "node:test";
import { ayesha, bilal, createWorld, hina, sana, seed, wildflower } from "./support.mts";
import { findClashes } from "../src/services/planner/planner-service.ts";
import { createTemplateTasks } from "../src/services/wedding/task-template-factory.ts";

const W = "wedding-ayesha";
const event = (changes = {}) => ({ name: "Dholki", date: "2027-04-20", startTime: "18:00", endTime: "22:00", venue: "Home", city: "Lahore", guestCapacity: 20, tableCount: 2, seatsPerTable: 10, budget: 0, ...changes });

test("the couple and their planner edit the same event", async () => {
  const world = createWorld();
  await world.planner().events.save(W, event());
  const saved = (await world.couple().events.list(W)).find((item) => item.name === "Dholki")!;
  await world.couple().events.save(W, event({ venue: "Garden" }), saved.id);
  assert.equal((await world.planner().events.list(W)).find((item) => item.id === saved.id)!.venue, "Garden");
  await assert.rejects(world.planner(bilal).events.list(W), /permission/);
});

test("event rules: no past date, no impossible times, capacity within the seats, no early completion", async () => {
  const { events } = createWorld().couple();
  await assert.rejects(events.save(W, event({ date: "2026-12-01" })), /has not passed/);
  await assert.rejects(events.save(W, event({ endTime: "17:00" })), /after the start/);
  await assert.rejects(events.save(W, event({ guestCapacity: 21 })), /seats at the tables/);
  await assert.rejects(events.setStatus("event-wedding", "completed"), /on or after/);
  await assert.rejects(events.delete("event-wedding"), /open bookings/);
  await assert.rejects(events.setStatus("event-wedding", "cancelled"), /open bookings/);
  await assert.rejects(events.save(W, { ...(await events.list(W)).find((item) => item.id === "event-wedding")!, date: "2027-05-05" }, "event-wedding"), /cannot be moved/);
});

test("guest capacity and table seats are enforced, and declined guests free their place", async () => {
  const world = createWorld();
  const { events, guests } = world.couple();
  await events.save(W, event({ guestCapacity: 2, tableCount: 2, seatsPerTable: 1 }));
  const id = (await events.list(W)).find((item) => item.name === "Dholki")!.id;
  const add = (name: string, tableNumber: number | null, status: "Confirmed" | "Declined" = "Confirmed") => guests.save(W, { name, status, attendance: [{ eventId: id, meal: "standard", tableNumber }] });
  await add("One", 1);
  await assert.rejects(add("Two", 1), /table 1 is full/);
  await assert.rejects(add("Two", 3), /between 1 and 2/);
  await add("Two", 2);
  await assert.rejects(add("Three", null), /at guest capacity/);
  await add("Three", null, "Declined");
  await assert.rejects(events.save(W, event({ guestCapacity: 1, tableCount: 1, seatsPerTable: 1 }), id), /capacity/);
  await events.save(W, event({ guestCapacity: 4, tableCount: 4, seatsPerTable: 1 }), id);
  assert.equal((await world.deps.tables.list()).filter((table) => table.eventId === id).length, 4);
  await events.delete(id);
  assert.equal((await world.deps.tables.list()).some((table) => table.eventId === id), false);
});

test("a task waits for the tasks it depends on", async () => {
  const world = createWorld();
  const { tasks } = world.couple();
  await assert.rejects(tasks.setStatus("task-catering", "In progress"), /depends on/);
  await tasks.setStatus("task-guests", "Done");
  await tasks.setStatus("task-catering", "In progress");
  await assert.rejects(tasks.setStatus("task-guests", "Open"), /Reopen the tasks/);
});

test("Factory: a template builds linked tasks with deadlines before the event", () => {
  let id = 0;
  const wedding = seed("events").find((item: { id: string }) => item.id === "event-wedding");
  for (const template of seed("task_templates")) {
    const tasks = createTemplateTasks(wedding, template, () => String(++id), "2027-01-01");
    assert.equal(tasks.length, template.tasks.length);
    assert.ok(tasks.every((task) => task.deadline! >= "2027-01-01" && task.deadline! <= wedding.date));
    assert.ok(tasks.every((task) => task.dependencyIds.every((dependency) => tasks.some((other) => other.id === dependency))));
  }
});

test("a planner can change a task's name and deadline", async () => {
  const world = createWorld();
  await world.planner().tasks.update("task-guests", { title: "Finish guest list", deadline: "2027-01-25", priority: "low" });
  assert.equal((await world.couple().tasks.list(W)).find((task) => task.id === "task-guests")!.title, "Finish guest list");
  await assert.rejects(world.vendor().tasks.update("task-stage", { title: "x", deadline: null, priority: "low" }), /permission/);
});

test("a template can be used once for an event", async () => {
  const { tasks } = createWorld().couple();
  await tasks.applyTemplate("event-wedding");
  await assert.rejects(tasks.applyTemplate("event-wedding"), /already has tasks/);
});

test("a planner gives a task to a booked vendor, who can finish it", async () => {
  const world = createWorld();
  const { tasks } = world.planner();
  await assert.rejects(tasks.assign("task-runsheet", "sufi-sounds"), /booked for this wedding/);
  await tasks.assign("task-runsheet", "wildflower-decor");
  const own = await world.vendor().tasks.listForVendor();
  assert.deepEqual(own.map((task) => task.id).sort(), ["task-runsheet", "task-stage"]);
  await world.vendor().tasks.setStatus("task-stage", "Done");
  await assert.rejects(world.vendor().tasks.setStatus("task-guests", "Done"), /permission/);
});

test("a task reminder is sent once when its deadline is close", async () => {
  const world = createWorld();
  await world.advance(17);
  await world.rules.run();
  const notices = (await world.couple().notices.list()).filter((item) => item.text.startsWith("Reminder"));
  assert.equal(notices.length, 1);
  assert.match(notices[0].text, /Prepare guest list/);
});

test("a planner needs the couple's consent", async () => {
  const world = createWorld();
  const { planner } = world.planner(bilal);
  await assert.rejects(planner.requestWedding(ayesha.email), /already has a planner/);
  await planner.requestWedding(hina.email);
  await assert.rejects(planner.getOverview("wedding-hina"), /permission/);
  await world.couple(hina).wedding.answerPlanner(true);
  assert.equal((await planner.getOverview("wedding-hina")).wedding.coupleNames, "Hina & Omar");
  await world.couple(hina).wedding.removePlanner();
  await assert.rejects(planner.getOverview("wedding-hina"), /permission/);
});

test("the planner is warned about overlapping places and vendors", async () => {
  const world = createWorld();
  assert.deepEqual(await world.planner().planner.findClashes(), []);
  const base = { ...seed("events")[2], coupleNames: "A" };
  const same = { ...base, id: "other", coupleNames: "B" };
  assert.match(findClashes([base, same], [])[0].text, /same time/);
  assert.deepEqual(findClashes([base, { ...same, startTime: "23:00", endTime: "23:30" }], []), [], "back-to-back events do not clash");
  const booking = seed("bookings")[0];
  const clash = findClashes([base, { ...same, venue: "Elsewhere" }], [{ ...booking, eventId: base.id }, { ...booking, id: "b2", eventId: "other" }]);
  assert.match(clash[0].text, /Wildflower Event Decor is booked/);
});

test("vendor suggestions are free on the day and fit the budget that is left", async () => {
  const { planner } = createWorld().planner();
  const decor = await planner.suggestVendors("event-wedding", "Catering");
  assert.ok(decor.vendors.length > 0);
  assert.ok(decor.vendors.every((item) => item.isAvailable && item.estimatedPrice <= decor.budgetLeft!));
  assert.deepEqual((await planner.suggestVendors("event-wedding", "Venue")).vendors, [], "the marquee is taken and little budget is left");
});

test("a planner's note reaches the couple and the vendors of that wedding only", async () => {
  const world = createWorld();
  await world.planner().planner.postNote(W, "Rehearsal at 5 pm.");
  assert.equal((await world.couple().notices.listNotes())[0].text, "Rehearsal at 5 pm.");
  assert.equal((await world.vendor().notices.listNotes())[0].text, "Rehearsal at 5 pm.");
  assert.deepEqual(await world.couple(hina).notices.listNotes(), []);
  assert.throws(() => world.planner(wildflower).planner, /permission/);
  assert.equal(sana.role, "planner");
});

test("the budget warns by category and keeps hand-written expenses editable", async () => {
  const { budget } = createWorld().couple();
  await budget.setCategory(W, "Other", 10_000);
  const { summary } = await budget.get(W);
  assert.equal(summary.lines.find((line) => line.category === "Other")!.remaining, -35_000);
  await budget.deleteExpense("expense-cards");
  await assert.rejects(budget.addExpense(W, { category: "Nope", title: "x", amount: 5, date: "2027-01-01" }), /valid category/);
});

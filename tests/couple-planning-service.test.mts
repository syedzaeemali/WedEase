import assert from "node:assert/strict";
import { test } from "node:test";
import { COUPLE_WORKSPACE_STORAGE_KEY, LocalStorageCoupleWorkspaceRepository, type CoupleWorkspaceRepository } from "../src/repositories/couple/local-storage-workspace-repository.ts";
import { CouplePlanningService, PlanningValidationError } from "../src/services/couple/couple-planning-service.ts";
import type { CoupleWorkspaceState, GuestInput, WeddingEventInput } from "../src/features/couple/model.ts";

function makeWorkspace(): CoupleWorkspaceState {
  const event: WeddingEventInput = {
    name: "Wedding", date: "2027-04-27", venue: "Garden Hall", city: "Lahore",
    guestCapacity: 3, tableCount: 2, seatsPerTable: 2, budget: 500000, color: "#8951A3",
  };
  return {
    profile: {
      weddingName: "Ayesha & Ali Wedding", coupleNames: "Ayesha & Ali",
      date: "2027-04-27", venue: "Garden Hall", city: "Lahore",
    },
    budget: 1000000,
    tasks: [],
    events: [{ ...event, id: "event-wedding" }],
    guests: [],
    expenses: [{ id: "expense-catering", name: "Catering", amount: 0, budget: 1000000, color: "#D8AE6B" }],
  };
}

class MemoryWorkspaceRepository implements CoupleWorkspaceRepository {
  value: CoupleWorkspaceState;
  writes = 0;

  constructor(value = makeWorkspace()) {
    this.value = structuredClone(value);
  }

  async load() {
    return structuredClone(this.value);
  }

  async save(workspace: CoupleWorkspaceState) {
    this.value = structuredClone(workspace);
    this.writes += 1;
  }
}

function makeGuest(overrides: Partial<GuestInput> = {}): GuestInput {
  return {
    name: "Guest",
    status: "Confirmed",
    eventIds: ["event-wedding"],
    tableAssignments: [],
    mealPreferences: [{ eventId: "event-wedding", preference: "standard" }],
    ...overrides,
  };
}

function makeService(workspace = makeWorkspace()) {
  const repository = new MemoryWorkspaceRepository(workspace);
  let sequence = 0;
  const service = new CouplePlanningService(repository, () => `generated-${++sequence}`, async () => {});
  return { repository, service };
}

test("wedding profile is trimmed, validated, and saved through the repository", async () => {
  const { repository, service } = makeService();
  const updated = await service.updateWeddingProfile({
    weddingName: "  Ayesha and Ali  ", coupleNames: " Ayesha & Ali ",
    date: "2027-04-27", venue: " Garden Hall ", city: " Lahore ",
  });
  assert.equal(updated.profile.weddingName, "Ayesha and Ali");
  assert.equal(updated.profile.venue, "Garden Hall");
  assert.equal(repository.writes, 1);
  await assert.rejects(
    service.updateWeddingProfile({ ...updated.profile, weddingName: "  " }),
    PlanningValidationError,
  );
});

test("event capacity cannot exceed configured table seats", async () => {
  const { service } = makeService();
  await assert.rejects(
    service.saveEvent({
      name: "Reception", date: "2027-04-28", venue: "Garden Hall", city: "Lahore",
      guestCapacity: 21, tableCount: 2, seatsPerTable: 10, budget: 300000, color: "#8951A3",
    }),
    /Guest capacity cannot exceed/,
  );
});

test("guest event attendance cannot exceed event guest capacity", async () => {
  const workspace = makeWorkspace();
  workspace.events[0].guestCapacity = 1;
  const { service } = makeService(workspace);
  await service.saveGuest(makeGuest({ name: "First" }));
  await assert.rejects(service.saveGuest(makeGuest({ name: "Second" })), /at guest capacity/);
});

test("table seating rejects over-capacity assignments", async () => {
  const { service } = makeService();
  await service.saveGuest(makeGuest({ name: "First", tableAssignments: [{ eventId: "event-wedding", tableNumber: 1 }] }));
  await service.saveGuest(makeGuest({ name: "Second", tableAssignments: [{ eventId: "event-wedding", tableNumber: 1 }] }));
  await assert.rejects(
    service.saveGuest(makeGuest({ name: "Third", tableAssignments: [{ eventId: "event-wedding", tableNumber: 1 }] })),
    /table 1 is full/,
  );
});

test("editing a guest replaces their record and event deletion removes stale assignments", async () => {
  const { service } = makeService();
  const withGuest = await service.saveGuest(makeGuest({ name: "Original" }));
  const guestId = withGuest.guests[0].id;
  const edited = await service.saveGuest(makeGuest({ name: "Updated", status: "Pending" }), guestId);
  assert.equal(edited.guests.length, 1);
  assert.equal(edited.guests[0].name, "Updated");
  const afterDelete = await service.deleteEvent("event-wedding");
  assert.equal(afterDelete.events.length, 0);
  assert.deepEqual(afterDelete.guests[0].eventIds, []);
  assert.deepEqual(afterDelete.guests[0].tableAssignments, []);
});

test("catering quantities count confirmed guests assigned to the selected event", async () => {
  const { service } = makeService();
  await service.saveGuest(makeGuest({ name: "Veg", mealPreferences: [{ eventId: "event-wedding", preference: "vegetarian" }] }));
  await service.saveGuest(makeGuest({ name: "Pending", status: "Pending", mealPreferences: [{ eventId: "event-wedding", preference: "vegan" }] }));
  const workspace = await service.getWorkspace();
  const quantities = (await import("../src/features/couple/model.ts")).getCateringQuantities(workspace.guests, "event-wedding");
  assert.deepEqual(quantities, { standard: 0, vegetarian: 1, vegan: 0, halal: 0 });
});
test("localStorage repository loads its JSON seed and persists a workspace snapshot", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const repository = new LocalStorageCoupleWorkspaceRepository(makeWorkspace(), () => storage);
  const seeded = await repository.load();
  assert.equal(seeded.profile.weddingName, "Ayesha & Ali Wedding");
  seeded.profile.weddingName = "Saved wedding";
  await repository.save(seeded);
  assert.equal(values.has(COUPLE_WORKSPACE_STORAGE_KEY), true);
  assert.equal((await repository.load()).profile.weddingName, "Saved wedding");
});

test("localStorage repository reports malformed saved JSON", async () => {
  const storage = {
    getItem: () => "{not-json",
    setItem: () => {},
  };
  const repository = new LocalStorageCoupleWorkspaceRepository(makeWorkspace(), () => storage);
  await assert.rejects(repository.load(), /Wedding data could not be loaded/);
});
test("meal preferences and catering counts are independent for each event", async () => {
  const { service } = makeService();
  const withSecondEvent = await service.saveEvent({
    name: "Reception", date: "2027-04-28", venue: "Garden Hall", city: "Lahore",
    guestCapacity: 3, tableCount: 2, seatsPerTable: 2, budget: 300000, color: "#B68AD0",
  });
  const receptionId = withSecondEvent.events[1].id;
  await service.saveGuest(makeGuest({
    name: "Guest at both events",
    eventIds: ["event-wedding", receptionId],
    mealPreferences: [
      { eventId: "event-wedding", preference: "vegetarian" },
      { eventId: receptionId, preference: "vegan" },
    ],
  }));
  const workspace = await service.getWorkspace();
  const { getCateringQuantities } = await import("../src/features/couple/model.ts");
  assert.equal(getCateringQuantities(workspace.guests, "event-wedding").vegetarian, 1);
  assert.equal(getCateringQuantities(workspace.guests, receptionId).vegan, 1);
});

test("repository rejects saved data with invalid workspace shape", async () => {
  const storage = {
    getItem: () => JSON.stringify({ profile: {}, budget: "bad", tasks: [], events: [], guests: [], expenses: [] }),
    setItem: () => {},
  };
  const repository = new LocalStorageCoupleWorkspaceRepository(makeWorkspace(), () => storage);
  await assert.rejects(repository.load(), /unsupported shape/);
});
test("deleting a guest removes the record and releases event/table capacity", async () => {
  const workspace = makeWorkspace();
  workspace.events[0].guestCapacity = 1;
  const { service } = makeService(workspace);
  const populated = await service.saveGuest(makeGuest({
    name: "Remove me",
    tableAssignments: [{ eventId: "event-wedding", tableNumber: 1 }],
  }));
  const guestId = populated.guests[0].id;
  const empty = await service.deleteGuest(guestId);
  assert.equal(empty.guests.length, 0);
  const replacement = await service.saveGuest(makeGuest({ name: "Replacement" }));
  assert.equal(replacement.guests.length, 1);
  assert.equal(replacement.guests[0].name, "Replacement");
});

test("event edits cannot invalidate existing guest or table assignments", async () => {
  const { service } = makeService();
  await service.saveGuest(makeGuest({
    name: "Seated guest",
    tableAssignments: [{ eventId: "event-wedding", tableNumber: 2 }],
  }));
  await assert.rejects(service.saveEvent({
    name: "Wedding", date: "2027-04-27", venue: "Garden Hall", city: "Lahore",
    guestCapacity: 2, tableCount: 1, seatsPerTable: 2, budget: 500000, color: "#8951A3",
  }, "event-wedding"), /Move guests from tables above 1/);
});

test("category budget changes recalculate the wedding budget and preserve exact totals", async () => {
  const workspace = makeWorkspace();
  workspace.expenses.push({ id: "expense-other", name: "Others", amount: 0, budget: 0, color: "#D6B9A2" });
  const { service } = makeService(workspace);
  const resized = await service.updateBudget(555555);
  assert.equal(resized.budget, 555555);
  assert.equal(resized.expenses.reduce((total, expense) => total + expense.budget, 0), 555555);
  const categoryUpdated = await service.updateExpenseBudget("expense-other", 45000);
  assert.equal(categoryUpdated.budget, categoryUpdated.expenses.reduce((total, expense) => total + expense.budget, 0));
  assert.equal(categoryUpdated.expenses.find((expense) => expense.id === "expense-other")?.budget, 45000);
});

test("task dependencies block work until prerequisites are done", async () => {
  const { service } = makeService();
  const first = await service.addTask("Confirm venue");
  const prerequisiteId = first.tasks[0].id;
  const second = await service.addTask("Confirm vendor schedule", { eventId: "event-wedding", dependencyIds: [prerequisiteId] });
  const dependentId = second.tasks[1].id;
  await assert.rejects(service.startTask(dependentId), /Complete this task's dependencies/);
  const afterPrerequisite = await service.transitionTask(prerequisiteId, "complete");
  assert.equal(afterPrerequisite.tasks.find((task) => task.id === dependentId)?.status, "Open");
  const started = await service.startTask(dependentId);
  assert.equal(started.tasks.find((task) => task.id === dependentId)?.status, "In Progress");
});

test("event task factory creates date-offset tasks and rejects reapplying a template", async () => {
  const { service } = makeService();
  const template = {
    eventType: "Wedding",
    tasks: [
      { templateId: "confirm-venue", title: "Confirm venue", daysBeforeEvent: 30, dependsOnTemplateIds: [] },
      { templateId: "final-count", title: "Send final count", daysBeforeEvent: 7, dependsOnTemplateIds: ["confirm-venue"] },
    ],
  };
  const workspace = await service.applyTaskTemplate("event-wedding", [template]);
  const created = workspace.tasks.filter((task) => task.eventId === "event-wedding");
  assert.equal(created.length, 2);
  assert.equal(created[0].deadline, "2027-03-28");
  assert.deepEqual(created[1].dependencyIds, [created[0].id]);
  await assert.rejects(service.applyTaskTemplate("event-wedding", [template]), /already has tasks from a template/);
});

test("deleting an event removes its meals and keeps its tasks as general tasks", async () => {
  const { service } = makeService();
  await service.saveGuest(makeGuest());
  await service.addTask("Confirm menu", { eventId: "event-wedding" });
  const workspace = await service.deleteEvent("event-wedding");
  assert.deepEqual(workspace.guests[0].mealPreferences, []);
  assert.equal(workspace.tasks[0].eventId, null);
  await service.saveGuest({ ...workspace.guests[0], name: "Still editable" }, workspace.guests[0].id);
});

test("two couples in one browser have separate workspaces", async () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  const first = new LocalStorageCoupleWorkspaceRepository(makeWorkspace(), () => storage, "couple-1");
  const second = new LocalStorageCoupleWorkspaceRepository(makeWorkspace(), () => storage, "couple-2");
  await first.save({ ...(await first.load()), budget: 5 });
  assert.equal((await first.load()).budget, 5);
  assert.equal((await second.load()).budget, 1000000);
});

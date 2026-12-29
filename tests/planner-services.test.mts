import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSchedule, isClient, isPlannerEvent, isPlannerTask, type PlannerEventInput, type PlannerTaskInput } from "../src/features/planner/model.ts";
import { describeDueDate, localToday } from "../src/lib/dates.ts";
import { AccessDeniedError } from "../src/services/auth/access-policy.ts";
import { ClientService } from "../src/services/planner/client-service.ts";
import { UserCoupleDirectory } from "../src/services/planner/couple-directory.ts";
import { PlannerEventService } from "../src/services/planner/planner-event-service.ts";
import { PlannerTaskService } from "../src/services/planner/planner-task-service.ts";
import { bilal, makeRepositories, readSeed, sana, sequence, wildflower } from "./helpers.mts";

const event: PlannerEventInput = { clientId: "client-demo-1", name: "Reception", date: "2027-04-28", venue: "Garden Marquee", city: "Lahore", status: "planning" };
const task: PlannerTaskInput = { clientId: "client-demo-1", eventId: "event-demo-1", title: "Book lights", description: "", dueDate: "2027-03-01", priority: "high", status: "to do" };

function make(identity = sana) {
  const repositories = makeRepositories();
  const createId = sequence("new");
  return {
    repositories,
    clients: new ClientService(identity, { ...repositories, createId, couples: new UserCoupleDirectory(repositories.users) }),
    events: new PlannerEventService(identity, { ...repositories, createId }),
    tasks: new PlannerTaskService(identity, { ...repositories, createId }),
  };
}

test("planner demo data matches the shared types", () => {
  assert.ok(readSeed<unknown>("planner/clients.json").every(isClient));
  assert.ok(readSeed<unknown>("planner/events.json").every(isPlannerEvent));
  assert.ok(readSeed<unknown>("planner/tasks.json").every(isPlannerTask));
});

test("a planner assigns only couples without a planner", async () => {
  const { clients } = make();
  assert.deepEqual((await clients.listUnassignedCouples()).map((couple) => couple.id), ["user-couple-hina"]);
  await clients.create({ coupleId: "user-couple-hina", phone: "+92 300 1111111", notes: "" });
  assert.equal((await clients.list()).length, 2);
  await assert.rejects(clients.create({ coupleId: "user-couple-ayesha", phone: "+92 300 1111111", notes: "" }), /does not have a planner/);
  await assert.rejects(clients.create({ coupleId: "user-admin", phone: "+92 300 1111111", notes: "" }), /Choose a couple/);
});

test("planner events support CRUD and reject duplicates and invalid links", async () => {
  const { events } = make();
  await events.create(event);
  await events.update("event-new-1", { ...event, status: "confirmed" });
  const saved = (await events.list()).find((item) => item.id === "event-new-1");
  assert.equal(saved?.status, "confirmed");
  assert.equal(saved?.coupleId, "user-couple-ayesha");
  await assert.rejects(events.create({ ...event, name: "reception" }), /already has that event/);
  await assert.rejects(events.create({ ...event, clientId: "missing" }), /your own clients/);
  await assert.rejects(events.create({ ...event, date: "2027-02-30" }), /valid date/);
  await events.delete("event-new-1");
  assert.equal((await events.list()).length, 2);
});

test("planner tasks can be created, edited, completed and deleted", async () => {
  const { tasks } = make();
  await tasks.create(task);
  await tasks.update("task-new-1", { ...task, title: "Book stage lights" });
  await tasks.setStatus("task-new-1", "done");
  const saved = (await tasks.list()).find((item) => item.id === "task-new-1");
  assert.equal(saved?.title, "Book stage lights");
  assert.equal(saved?.status, "done");
  await tasks.delete("task-new-1");
  assert.equal((await tasks.list()).length, 3);
  await assert.rejects(tasks.create({ ...task, dueDate: "" }), /valid date/);
  await assert.rejects(tasks.create({ ...task, eventId: "missing" }), /belongs to this client/);
});

test("linked records must be removed before a client or event", async () => {
  const { clients, events } = make();
  await assert.rejects(clients.delete("client-demo-1"), /events and tasks first/);
  await assert.rejects(events.delete("event-demo-1"), /tasks first/);
});

test("a planner cannot see or change another planner's work", async () => {
  const { clients, events, tasks, repositories } = make(bilal);
  assert.deepEqual([await clients.list(), await events.list(), await tasks.list()], [[], [], []]);
  await assert.rejects(clients.listBookings("client-demo-1"), AccessDeniedError);
  await assert.rejects(clients.update("client-demo-1", { phone: "+92 300 1111111", notes: "" }), AccessDeniedError);
  await assert.rejects(events.delete("event-demo-2"), AccessDeniedError);
  await assert.rejects(tasks.setStatus("task-demo-1", "done"), AccessDeniedError);
  assert.throws(() => new PlannerEventService(wildflower, repositories), AccessDeniedError);
});

test("a planner sees bookings only for the assigned couple", async () => {
  const bookings = await make().clients.listBookings("client-demo-1");
  assert.ok(bookings.length > 0 && bookings.every((item) => item.coupleId === "user-couple-ayesha"));
});

test("schedule is in date order and leaves out finished work", async () => {
  const { events, tasks } = make();
  await tasks.setStatus("task-demo-2", "done");
  await events.update("event-demo-2", { ...event, name: "Wedding", date: "2027-04-27", status: "cancelled" });
  const schedule = buildSchedule(await events.list(), await tasks.list());
  assert.deepEqual(schedule.map((entry) => entry.id), ["task-demo-1", "task-demo-3", "event-demo-1"]);
});

test("due dates use the local calendar day", () => {
  assert.equal(localToday(new Date(2027, 0, 1, 0, 30)), "2027-01-01");
  assert.equal(describeDueDate("2027-01-01", "2027-01-01"), "Due today");
  assert.equal(describeDueDate("2026-12-31", "2027-01-01"), "1 day overdue");
  assert.equal(describeDueDate("2027-01-03", "2027-01-01"), "Due in 2 days");
});

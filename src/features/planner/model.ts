import { hasStrings, isRecord, isStringOrNull } from "../../lib/guards.ts";

export const eventStatuses = ["planning", "confirmed", "completed", "cancelled"] as const;
export type EventStatus = (typeof eventStatuses)[number];
export const taskPriorities = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof taskPriorities)[number];
export const taskStatuses = ["to do", "in progress", "done"] as const;
export type PlannerTaskStatus = (typeof taskStatuses)[number];

/** Links a planner to a couple account. Name and email stay in the user record, so they are never duplicated. */
export type Client = { id: string; plannerId: string; coupleId: string; phone: string; notes: string };
export type ClientInput = Pick<Client, "coupleId" | "phone" | "notes">;
export type CoupleContact = { id: string; name: string; email: string };
export type ClientDetails = Client & { name: string; email: string };

export type PlannerEvent = {
  id: string;
  plannerId: string;
  clientId: string;
  coupleId: string;
  name: string;
  date: string;
  venue: string;
  city: string;
  status: EventStatus;
};
export type PlannerEventInput = Omit<PlannerEvent, "id" | "plannerId" | "coupleId">;

export type PlannerTask = {
  id: string;
  plannerId: string;
  clientId: string;
  eventId: string | null;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: PlannerTaskStatus;
};
export type PlannerTaskInput = Omit<PlannerTask, "id" | "plannerId">;

export type ScheduleEntry = { id: string; date: string; kind: "Event" | "Task"; title: string; clientId: string; detail: string };

/** One timeline of open tasks and events that are not cancelled, oldest first. */
export function buildSchedule(events: PlannerEvent[], tasks: PlannerTask[]): ScheduleEntry[] {
  return [
    ...events.filter((event) => event.status !== "cancelled").map((event): ScheduleEntry => ({
      id: event.id, date: event.date, kind: "Event", title: event.name, clientId: event.clientId, detail: `${event.venue}, ${event.city}`,
    })),
    ...tasks.filter((task) => task.status !== "done").map((task): ScheduleEntry => ({
      id: task.id, date: task.dueDate, kind: "Task", title: task.title, clientId: task.clientId, detail: `${task.priority} priority`,
    })),
  ].sort((left, right) => left.date.localeCompare(right.date) || left.title.localeCompare(right.title));
}

export function isClient(value: unknown): value is Client {
  return isRecord(value) && hasStrings(value, ["id", "plannerId", "coupleId", "phone", "notes"]);
}

export function isPlannerEvent(value: unknown): value is PlannerEvent {
  return isRecord(value) && hasStrings(value, ["id", "plannerId", "clientId", "coupleId", "name", "date", "venue", "city"]) &&
    eventStatuses.includes(value.status as EventStatus);
}

export function isPlannerTask(value: unknown): value is PlannerTask {
  return isRecord(value) && hasStrings(value, ["id", "plannerId", "clientId", "title", "description", "dueDate"]) &&
    isStringOrNull(value.eventId) && taskPriorities.includes(value.priority as TaskPriority) &&
    taskStatuses.includes(value.status as PlannerTaskStatus);
}

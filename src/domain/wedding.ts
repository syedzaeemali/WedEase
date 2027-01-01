import { shape } from "../lib/guards.ts";

/** One shared wedding. The couple owns it and an accepted planner coordinates it: both see the same events and tasks. */
export type Wedding = {
  id: string;
  coupleId: string;
  plannerId: string | null;
  /** A planner who asked to coordinate this wedding. The couple must accept first. */
  requestedPlannerId: string | null;
  weddingName: string;
  coupleNames: string;
  date: string;
  venue: string;
  city: string;
  requirements: string;
};
export type WeddingDetailsInput = Pick<Wedding, "weddingName" | "coupleNames" | "date" | "venue" | "city" | "requirements">;

export const eventStatuses = ["planning", "confirmed", "completed", "cancelled"] as const;
export type EventStatus = (typeof eventStatuses)[number];
export type WeddingEvent = {
  id: string;
  weddingId: string;
  name: string;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  city: string;
  guestCapacity: number;
  budget: number;
  status: EventStatus;
};
/** One table of one event. Every table at an event has the same number of seats. */
export type WeddingTable = { id: string; weddingId: string; eventId: string; number: number; seats: number };
/** An event together with its table plan, as screens show it. */
export type EventDetails = WeddingEvent & { tableCount: number; seatsPerTable: number };
export type WeddingEventInput = Omit<EventDetails, "id" | "weddingId" | "status">;

export function withTables(event: WeddingEvent, tables: WeddingTable[]): EventDetails {
  const own = tables.filter((table) => table.eventId === event.id);
  return { ...event, tableCount: own.length, seatsPerTable: own[0]?.seats ?? 0 };
}

export const guestStatuses = ["Pending", "Confirmed", "Declined"] as const;
export const mealPreferences = ["standard", "vegetarian", "vegan", "halal"] as const;
export type GuestStatus = (typeof guestStatuses)[number];
export type MealPreference = (typeof mealPreferences)[number];
/** What one guest does at one event. */
export type Attendance = { eventId: string; meal: MealPreference; tableNumber: number | null };
export type Guest = { id: string; weddingId: string; name: string; status: GuestStatus; attendance: Attendance[] };
export type GuestInput = Pick<Guest, "name" | "status" | "attendance">;

export const taskStatuses = ["Open", "In progress", "Done"] as const;
export type SavedTaskStatus = (typeof taskStatuses)[number];
/** "Blocked" is worked out from the tasks this one depends on, so it can never be out of date. */
export type TaskStatus = SavedTaskStatus | "Blocked";
export const taskPriorities = ["low", "medium", "high"] as const;
export type TaskPriority = (typeof taskPriorities)[number];
/** "couple", "planner", or the ID of a booked vendor. */
export type Task = {
  id: string;
  weddingId: string;
  title: string;
  eventId: string | null;
  deadline: string | null;
  priority: TaskPriority;
  assignee: string;
  dependencyIds: string[];
  status: SavedTaskStatus;
};
export type TaskInput = Pick<Task, "title" | "eventId" | "deadline" | "priority" | "assignee" | "dependencyIds">;

export type BudgetCategory = { id: string; weddingId: string; name: string; amount: number };
export type Expense = {
  id: string;
  weddingId: string;
  category: string;
  title: string;
  amount: number;
  date: string;
  /** Set when a booking created this expense. Those rows follow the booking and cannot be edited by hand. */
  bookingId: string | null;
};
export type Note = { id: string; weddingId: string; authorName: string; text: string; createdAt: string };

export const isWedding = shape<Wedding>({
  id: "string", coupleId: "string", plannerId: "string?", requestedPlannerId: "string?", weddingName: "string", coupleNames: "string",
  date: "string", venue: "string", city: "string", requirements: "string",
});
export const isWeddingEvent = shape<WeddingEvent>({
  id: "string", weddingId: "string", name: "string", date: "string", startTime: "string", endTime: "string", venue: "string", city: "string",
  guestCapacity: "amount", budget: "amount", status: eventStatuses,
});
export const isWeddingTable = shape<WeddingTable>({ id: "string", weddingId: "string", eventId: "string", number: "amount", seats: "amount" });
export const isGuest = shape<Guest>({ id: "string", weddingId: "string", name: "string", status: guestStatuses, attendance: "list" });
export const isTask = shape<Task>({
  id: "string", weddingId: "string", title: "string", eventId: "string?", deadline: "string?", priority: taskPriorities,
  assignee: "string", dependencyIds: "list", status: taskStatuses,
});
export const isBudgetCategory = shape<BudgetCategory>({ id: "string", weddingId: "string", name: "string", amount: "amount" });
export const isExpense = shape<Expense>({ id: "string", weddingId: "string", category: "string", title: "string", amount: "amount", date: "string", bookingId: "string?" });
export const isNote = shape<Note>({ id: "string", weddingId: "string", authorName: "string", text: "string", createdAt: "string" });

export function getTaskStatus(task: Task, tasks: Task[]): TaskStatus {
  if (task.status === "Done") return "Done";
  const waiting = task.dependencyIds.some((id) => tasks.find((item) => item.id === id)?.status !== "Done");
  return waiting ? "Blocked" : task.status;
}

/** Confirmed guests only: this is the number a caterer should prepare for. */
export function confirmedGuests(guests: Guest[], eventId: string): number {
  return guests.filter((guest) => guest.status === "Confirmed" && guest.attendance.some((item) => item.eventId === eventId)).length;
}

export function mealTotals(guests: Guest[], eventId: string): Record<MealPreference, number> {
  const totals: Record<MealPreference, number> = { standard: 0, vegetarian: 0, vegan: 0, halal: 0 };
  for (const guest of guests) {
    const attending = guest.attendance.find((item) => item.eventId === eventId);
    if (guest.status === "Confirmed" && attending) totals[attending.meal] += 1;
  }
  return totals;
}

export type BudgetLine = { category: string; budget: number; spent: number; remaining: number };
export type BudgetSummary = { lines: BudgetLine[]; total: number; spent: number; remaining: number };

export function summariseBudget(categories: BudgetCategory[], expenses: Expense[]): BudgetSummary {
  const names = [...new Set([...categories.map((item) => item.name), ...expenses.map((item) => item.category)])];
  const lines = names.map((category) => {
    const budget = categories.find((item) => item.name === category)?.amount ?? 0;
    const spent = expenses.filter((item) => item.category === category).reduce((sum, item) => sum + item.amount, 0);
    return { category, budget, spent, remaining: budget - spent };
  });
  const total = lines.reduce((sum, line) => sum + line.budget, 0);
  const spent = lines.reduce((sum, line) => sum + line.spent, 0);
  return { lines, total, spent, remaining: total - spent };
}

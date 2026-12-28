export const navigation = [
  { icon: "⌂", name: "Dashboard" },
  { icon: "♡", name: "Wedding Details" },
  { icon: "♧", name: "Guests & RSVPs" },
  { icon: "▦", name: "Events & Timeline" },
  { icon: "◉", name: "Budget & Expenses" },
  { icon: "♙", name: "Vendors & Services" },
  { icon: "▤", name: "Bookings" },
  { icon: "☑", name: "Tasks & Checklist" },
  { icon: "▱", name: "Documents" },
] as const;

export type WorkspaceSection = (typeof navigation)[number]["name"];
export type GuestStatus = "Pending" | "Confirmed" | "Declined";
export type MealPreference = "standard" | "vegetarian" | "vegan" | "halal";

export type TaskStatus = "Open" | "In Progress" | "Blocked" | "Done";
export type Task = {
  id: string;
  title: string;
  done: boolean;
  status?: TaskStatus;
  eventId?: string | null;
  deadline?: string | null;
  dependencyIds?: string[];
  templateId?: string | null;
};
export type TaskDetails = {
  eventId?: string | null;
  deadline?: string | null;
  dependencyIds?: string[];
};
export type WeddingProfile = {
  weddingName: string;
  coupleNames: string;
  date: string;
  venue: string;
  city: string;
};
export type WeddingEvent = {
  id: string;
  name: string;
  date: string;
  venue: string;
  city: string;
  guestCapacity: number;
  tableCount: number;
  seatsPerTable: number;
  budget: number;
  color: string;
};
export type TableAssignment = { eventId: string; tableNumber: number };
export type MealSelection = { eventId: string; preference: MealPreference };
export type Guest = {
  id: string;
  name: string;
  status: GuestStatus;
  eventIds: string[];
  tableAssignments: TableAssignment[];
  mealPreferences: MealSelection[];
};
export type GuestInput = Omit<Guest, "id">;
export type Expense = { id: string; name: string; amount: number; budget: number; color: string };
export type CoupleWorkspaceState = {
  profile: WeddingProfile;
  budget: number;
  tasks: Task[];
  events: WeddingEvent[];
  guests: Guest[];
  expenses: Expense[];
};
export type WeddingEventInput = Omit<WeddingEvent, "id">;

export function formatMoney(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-PK")}`;
}

export function getTaskProgress(tasks: Task[]): { completed: number; percent: number } {
  const completed = tasks.filter((task) => task.done).length;
  return { completed, percent: tasks.length ? Math.round((completed / tasks.length) * 100) : 0 };
}

export function getTaskStatus(task: Task, tasks: Task[]): TaskStatus {
  if (task.done || task.status === "Done") return "Done";
  if ((task.dependencyIds ?? []).some((dependencyId) => !tasks.find((item) => item.id === dependencyId)?.done)) {
    return "Blocked";
  }
  return task.status === "In Progress" ? "In Progress" : "Open";
}

export function getGuestCounts(guests: Guest[]): { confirmed: number; pending: number; declined: number } {
  return {
    confirmed: guests.filter((guest) => guest.status === "Confirmed").length,
    pending: guests.filter((guest) => guest.status === "Pending").length,
    declined: guests.filter((guest) => guest.status === "Declined").length,
  };
}

export function getTotalExpenses(expenses: Expense[]): number {
  return expenses.reduce((total, expense) => total + expense.amount, 0);
}

export function getBudgetCategories(expenses: Expense[]) {
  return expenses.map((expense) => ({
    ...expense,
    remaining: expense.budget - expense.amount,
    isOverBudget: expense.amount > expense.budget,
  }));
}

export function getBudgetUsage(spent: number, budget: number): number {
  return budget <= 0 ? 0 : Math.round((spent / budget) * 100);
}

export function getCateringQuantities(guests: Guest[], eventId: string): Record<MealPreference, number> {
  const quantities: Record<MealPreference, number> = {
    standard: 0,
    vegetarian: 0,
    vegan: 0,
    halal: 0,
  };
  for (const guest of guests) {
    const mealSelection = guest.mealPreferences.find((selection) => selection.eventId === eventId);
    if (guest.status === "Confirmed" && guest.eventIds.includes(eventId) && mealSelection) {
      quantities[mealSelection.preference] += 1;
    }
  }
  return quantities;
}

import type { CoupleWorkspaceState } from "../../features/couple/model.ts";

export const COUPLE_WORKSPACE_STORAGE_KEY = "wedease.couple-workspace.v1";

export interface CoupleWorkspaceRepository {
  load(): Promise<CoupleWorkspaceState>;
  save(workspace: CoupleWorkspaceState): Promise<void>;
}

type StoragePort = Pick<Storage, "getItem" | "setItem">;
type StorageProvider = () => StoragePort;

export class WorkspaceStorageError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "WorkspaceStorageError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isWorkspaceState(value: unknown): value is CoupleWorkspaceState {
  if (!isRecord(value) || !isRecord(value.profile)) return false;
  const profile = value.profile;
  if (![profile.weddingName, profile.coupleNames, profile.date, profile.venue, profile.city].every(isString)) return false;
  if (typeof value.budget !== "number" || !Number.isFinite(value.budget) || value.budget < 0) return false;
  if (!Array.isArray(value.tasks) || !value.tasks.every((task) =>
    isRecord(task) && isString(task.id) && isString(task.title) && typeof task.done === "boolean" &&
    (task.status === undefined || ["Open", "In Progress", "Blocked", "Done"].includes(String(task.status))) &&
    (task.eventId === undefined || task.eventId === null || isString(task.eventId)) &&
    (task.deadline === undefined || task.deadline === null || isString(task.deadline)) &&
    (task.dependencyIds === undefined || (Array.isArray(task.dependencyIds) && task.dependencyIds.every(isString))) &&
    (task.templateId === undefined || task.templateId === null || isString(task.templateId)))) return false;
  if (!Array.isArray(value.events) || !value.events.every((event) =>
    isRecord(event) && isString(event.id) && isString(event.name) && isString(event.date) &&
    isString(event.venue) && isString(event.city) && isString(event.color) &&
    [event.guestCapacity, event.tableCount, event.seatsPerTable, event.budget].every(
      (amount) => typeof amount === "number" && Number.isFinite(amount),
    ))) return false;
  if (!Array.isArray(value.guests) || !value.guests.every((guest) =>
    isRecord(guest) && isString(guest.id) && isString(guest.name) &&
    ["Pending", "Confirmed", "Declined"].includes(String(guest.status)) &&
    Array.isArray(guest.eventIds) && guest.eventIds.every(isString) &&
    Array.isArray(guest.tableAssignments) && guest.tableAssignments.every((assignment) =>
      isRecord(assignment) && isString(assignment.eventId) && Number.isInteger(assignment.tableNumber)) &&
    Array.isArray(guest.mealPreferences) && guest.mealPreferences.every((selection) =>
      isRecord(selection) && isString(selection.eventId) &&
      ["standard", "vegetarian", "vegan", "halal"].includes(String(selection.preference))))) return false;
  return Array.isArray(value.expenses) && value.expenses.every((expense) =>
    isRecord(expense) && isString(expense.id) && isString(expense.name) && isString(expense.color) &&
    typeof expense.amount === "number" && Number.isFinite(expense.amount) && expense.amount >= 0 &&
    (expense.budget === undefined || (typeof expense.budget === "number" && Number.isFinite(expense.budget) && expense.budget >= 0)));
}

function normalizeWorkspaceState(value: CoupleWorkspaceState, seed: CoupleWorkspaceState): CoupleWorkspaceState {
  const seededBudgets = new Map(seed.expenses.map((expense) => [expense.id, expense.budget]));
  return {
    ...value,
    tasks: value.tasks.map((task) => ({
      ...task,
      status: task.done ? "Done" : task.status ?? "Open",
      eventId: task.eventId ?? null,
      deadline: task.deadline ?? null,
      dependencyIds: task.dependencyIds ?? [],
      templateId: task.templateId ?? null,
    })),
    expenses: value.expenses.map((expense) => ({
      ...expense,
      budget: expense.budget ?? seededBudgets.get(expense.id) ?? 0,
    })),
  };
}

export class LocalStorageCoupleWorkspaceRepository implements CoupleWorkspaceRepository {
  private readonly seed: CoupleWorkspaceState;
  private readonly getStorage: StorageProvider;
  private readonly storageKey: string;

  constructor(seed: CoupleWorkspaceState, getStorage: StorageProvider = () => window.localStorage, ownerId?: string) {
    this.seed = seed;
    this.getStorage = getStorage;
    // Each couple has a separate record, so one account never reads another account's plan.
    this.storageKey = ownerId ? `${COUPLE_WORKSPACE_STORAGE_KEY}.${ownerId}` : COUPLE_WORKSPACE_STORAGE_KEY;
  }

  async load(): Promise<CoupleWorkspaceState> {
    try {
      const serialized = this.getStorage().getItem(this.storageKey);
      if (serialized === null) return structuredClone(this.seed);
      const parsed: unknown = JSON.parse(serialized);
      if (!isWorkspaceState(parsed)) throw new WorkspaceStorageError("Saved wedding data has an unsupported shape.");
      return normalizeWorkspaceState(parsed, this.seed);
    } catch (error) {
      if (error instanceof WorkspaceStorageError) throw error;
      throw new WorkspaceStorageError("Wedding data could not be loaded from this browser.", { cause: error });
    }
  }

  async save(workspace: CoupleWorkspaceState): Promise<void> {
    try {
      this.getStorage().setItem(this.storageKey, JSON.stringify(workspace));
    } catch (error) {
      throw new WorkspaceStorageError("Wedding data could not be saved in this browser.", { cause: error });
    }
  }
}

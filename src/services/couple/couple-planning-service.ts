import type {
  CoupleWorkspaceState,
  Guest,
  GuestInput,
  MealPreference,
  MealSelection,
  Task,
  WeddingEvent,
  WeddingEventInput,
  WeddingProfile,
} from "../../features/couple/model";
import type { CoupleWorkspaceRepository } from "../../repositories/couple/local-storage-workspace-repository";

export class PlanningValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlanningValidationError";
  }
}

type IdFactory = () => string;
type DelayProvider = () => Promise<void>;

const mealPreferences: MealPreference[] = ["standard", "vegetarian", "vegan", "halal"];

function requiredText(value: string, label: string): string {
  const normalized = value.trim();
  if (!normalized) throw new PlanningValidationError(`${label} is required.`);
  return normalized;
}

function validDate(value: string, label: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new PlanningValidationError(`${label} must be a valid date.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new PlanningValidationError(`${label} must be a valid date.`);
  }
  return value;
}

function nonNegativeInteger(value: number, label: string, allowZero = false): number {
  if (!Number.isInteger(value) || value < (allowZero ? 0 : 1)) {
    throw new PlanningValidationError(`${label} must be a ${allowZero ? "non-negative" : "positive"} whole number.`);
  }
  return value;
}

function validateEvent(input: WeddingEventInput): WeddingEventInput {
  const event = {
    ...input,
    name: requiredText(input.name, "Event name"),
    date: validDate(input.date, "Event date"),
    venue: requiredText(input.venue, "Event venue"),
    city: requiredText(input.city, "Event city"),
    guestCapacity: nonNegativeInteger(input.guestCapacity, "Guest capacity"),
    tableCount: nonNegativeInteger(input.tableCount, "Table count"),
    seatsPerTable: nonNegativeInteger(input.seatsPerTable, "Seats per table"),
    budget: nonNegativeInteger(input.budget, "Event budget", true),
  };
  if (event.guestCapacity > event.tableCount * event.seatsPerTable) {
    throw new PlanningValidationError("Guest capacity cannot exceed the seats provided by the event tables.");
  }
  return event;
}

function validateProfile(profile: WeddingProfile): WeddingProfile {
  return {
    weddingName: requiredText(profile.weddingName, "Wedding name"),
    coupleNames: requiredText(profile.coupleNames, "Couple names"),
    date: validDate(profile.date, "Wedding date"),
    venue: requiredText(profile.venue, "Wedding venue"),
    city: requiredText(profile.city, "Wedding city"),
  };
}

export class CouplePlanningService {
  private readonly repository: CoupleWorkspaceRepository;
  private readonly createId: IdFactory;
  private readonly simulateLatency: DelayProvider;

  constructor(
    repository: CoupleWorkspaceRepository,
    createId: IdFactory = () => crypto.randomUUID(),
    simulateLatency: DelayProvider = () => new Promise((resolve) => setTimeout(resolve, 120)),
  ) {
    this.repository = repository;
    this.createId = createId;
    this.simulateLatency = simulateLatency;
  }

  async getWorkspace(): Promise<CoupleWorkspaceState> {
    await this.simulateLatency();
    return this.repository.load();
  }

  async updateWeddingProfile(profile: WeddingProfile): Promise<CoupleWorkspaceState> {
    const validProfile = validateProfile(profile);
    return this.change((workspace) => { workspace.profile = validProfile; });
  }

  async saveEvent(input: WeddingEventInput, eventId?: string): Promise<CoupleWorkspaceState> {
    const validEvent = validateEvent(input);
    return this.change((workspace) => {
      const current = eventId ? workspace.events.find((event) => event.id === eventId) : undefined;
      if (eventId && !current) throw new PlanningValidationError("The event no longer exists.");
      const candidate: WeddingEvent = { ...validEvent, id: eventId ?? this.createId() };
      this.assertEventFitsCurrentGuests(workspace, candidate, eventId);
      workspace.events = current
        ? workspace.events.map((event) => event.id === eventId ? candidate : event)
        : [...workspace.events, candidate];
    });
  }

  async deleteEvent(eventId: string): Promise<CoupleWorkspaceState> {
    return this.change((workspace) => {
      if (!workspace.events.some((event) => event.id === eventId)) {
        throw new PlanningValidationError("The event no longer exists.");
      }
      workspace.events = workspace.events.filter((event) => event.id !== eventId);
      workspace.guests = workspace.guests.map((guest) => ({
        ...guest,
        eventIds: guest.eventIds.filter((id) => id !== eventId),
        tableAssignments: guest.tableAssignments.filter((assignment) => assignment.eventId !== eventId),
      }));
    });
  }

  async saveGuest(input: GuestInput, guestId?: string): Promise<CoupleWorkspaceState> {
    return this.change((workspace) => {
      const name = requiredText(input.name, "Guest name");
      const validMealSelections = input.mealPreferences;
      if (validMealSelections.some((selection) => !mealPreferences.includes(selection.preference))) {
        throw new PlanningValidationError("Choose a valid meal preference for each selected event.");
      }
      const current = guestId ? workspace.guests.find((guest) => guest.id === guestId) : undefined;
      if (guestId && !current) throw new PlanningValidationError("The guest no longer exists.");

      const eventIds = [...new Set(input.eventIds)];
      const assignedEvents = eventIds.map((id) => {
        const event = workspace.events.find((item) => item.id === id);
        if (!event) throw new PlanningValidationError("A selected event no longer exists.");
        return event;
      });
      const assignmentsByEvent = new Set<string>();
      for (const assignment of input.tableAssignments) {
        const event = assignedEvents.find((item) => item.id === assignment.eventId);
        if (!event) throw new PlanningValidationError("Assign a table only to an event selected for this guest.");
        if (assignmentsByEvent.has(assignment.eventId)) {
          throw new PlanningValidationError("A guest can have only one table per event.");
        }
        assignmentsByEvent.add(assignment.eventId);
        if (!Number.isInteger(assignment.tableNumber) || assignment.tableNumber < 1 || assignment.tableNumber > event.tableCount) {
          throw new PlanningValidationError(`${event.name}: table number must be between 1 and ${event.tableCount}.`);
        }
      }

      const mealEventIds = new Set<string>();
      for (const selection of validMealSelections) {
        if (!eventIds.includes(selection.eventId)) {
          throw new PlanningValidationError("Choose a meal only for an event assigned to this guest.");
        }
        if (mealEventIds.has(selection.eventId)) {
          throw new PlanningValidationError("A guest can have only one meal preference per event.");
        }
        mealEventIds.add(selection.eventId);
      }
      if (eventIds.some((id) => !mealEventIds.has(id))) {
        throw new PlanningValidationError("Choose a meal preference for each selected event.");
      }

      const candidate: Guest = {
        ...input,
        id: guestId ?? this.createId(),
        name,
        eventIds,
        tableAssignments: input.tableAssignments.map((assignment) => ({ ...assignment })),
        mealPreferences: validMealSelections.map((selection: MealSelection) => ({ ...selection })),
      };
      const otherGuests = workspace.guests.filter((guest) => guest.id !== guestId);

      for (const event of assignedEvents) {
        const eventGuests = otherGuests.filter((guest) => guest.status !== "Declined" && guest.eventIds.includes(event.id));
        if (candidate.status !== "Declined" && eventGuests.length + 1 > event.guestCapacity) {
          throw new PlanningValidationError(`${event.name} is at guest capacity (${event.guestCapacity}).`);
        }

        const assignment = candidate.tableAssignments.find((item) => item.eventId === event.id);
        if (!assignment || candidate.status === "Declined") continue;
        const tableGuests = eventGuests.filter((guest) => guest.tableAssignments.some(
          (item) => item.eventId === event.id && item.tableNumber === assignment.tableNumber,
        ));
        if (tableGuests.length + 1 > event.seatsPerTable) {
          throw new PlanningValidationError(`${event.name}, table ${assignment.tableNumber} is full (${event.seatsPerTable} seats).`);
        }
      }

      workspace.guests = current
        ? workspace.guests.map((guest) => guest.id === guestId ? candidate : guest)
        : [...workspace.guests, candidate];
    });
  }

  async deleteGuest(guestId: string): Promise<CoupleWorkspaceState> {
    return this.change((workspace) => {
      if (!workspace.guests.some((guest) => guest.id === guestId)) {
        throw new PlanningValidationError("The guest no longer exists.");
      }
      workspace.guests = workspace.guests.filter((guest) => guest.id !== guestId);
    });
  }

  async addTask(title: string): Promise<CoupleWorkspaceState> {
    const normalized = requiredText(title, "Task name");
    return this.change((workspace) => {
      const task: Task = { id: this.createId(), title: normalized, done: false };
      workspace.tasks = [...workspace.tasks, task];
    });
  }

  async toggleTask(taskId: string): Promise<CoupleWorkspaceState> {
    return this.change((workspace) => {
      workspace.tasks = workspace.tasks.map((task) => task.id === taskId ? { ...task, done: !task.done } : task);
    });
  }

  async deleteTask(taskId: string): Promise<CoupleWorkspaceState> {
    return this.change((workspace) => {
      workspace.tasks = workspace.tasks.filter((task) => task.id !== taskId);
    });
  }

  async updateBudget(amount: number): Promise<CoupleWorkspaceState> {
    const validAmount = nonNegativeInteger(amount, "Wedding budget", true);
    return this.change((workspace) => { workspace.budget = validAmount; });
  }

  async updateExpense(expenseId: string, amount: number): Promise<CoupleWorkspaceState> {
    const validAmount = nonNegativeInteger(amount, "Expense amount", true);
    return this.change((workspace) => {
      if (!workspace.expenses.some((expense) => expense.id === expenseId)) {
        throw new PlanningValidationError("The expense category no longer exists.");
      }
      workspace.expenses = workspace.expenses.map((expense) => expense.id === expenseId
        ? { ...expense, amount: validAmount }
        : expense);
    });
  }

  private assertEventFitsCurrentGuests(workspace: CoupleWorkspaceState, event: WeddingEvent, eventId?: string) {
    const assignedGuests = workspace.guests.filter((guest) => guest.status !== "Declined" && guest.eventIds.includes(event.id));
    if (assignedGuests.length > event.guestCapacity) {
      throw new PlanningValidationError(`${event.name} already has ${assignedGuests.length} assigned guests.`);
    }
    for (const assignment of assignedGuests.flatMap((guest) => guest.tableAssignments)) {
      if (assignment.eventId === event.id && assignment.tableNumber > event.tableCount) {
        throw new PlanningValidationError(`Move guests from tables above ${event.tableCount} before saving this event.`);
      }
    }
    for (let table = 1; table <= event.tableCount; table += 1) {
      const seated = assignedGuests.filter((guest) => guest.tableAssignments.some(
        (assignment) => assignment.eventId === event.id && assignment.tableNumber === table,
      )).length;
      if (seated > event.seatsPerTable) {
        throw new PlanningValidationError(`Table ${table} already exceeds the new seat limit.`);
      }
    }
    if (eventId && !workspace.events.some((current) => current.id === eventId)) {
      throw new PlanningValidationError("The event no longer exists.");
    }
  }

  private async change(update: (workspace: CoupleWorkspaceState) => void): Promise<CoupleWorkspaceState> {
    await this.simulateLatency();
    const workspace = structuredClone(await this.repository.load());
    update(workspace);
    await this.repository.save(workspace);
    return workspace;
  }
}
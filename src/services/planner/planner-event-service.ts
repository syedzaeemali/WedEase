import type { Identity } from "../../features/auth/model.ts";
import { eventStatuses, type Client, type PlannerEvent, type PlannerEventInput, type PlannerTask } from "../../features/planner/model.ts";
import { oneOf, requiredText, validDate, ValidationError } from "../../lib/validation.ts";
import type { CollectionRepository, ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireRole } from "../auth/access-policy.ts";

type Dependencies = {
  events: CollectionRepository<PlannerEvent>;
  clients: ReadRepository<Client>;
  tasks: ReadRepository<PlannerTask>;
  createId?: () => string;
};

export class PlannerEventService {
  private readonly plannerId: string;
  private readonly deps: Dependencies;
  private readonly createId: () => string;

  constructor(identity: Identity, deps: Dependencies) {
    requireRole(identity, "planner");
    this.plannerId = identity.id;
    this.deps = deps;
    this.createId = deps.createId ?? (() => crypto.randomUUID());
  }

  async list(): Promise<PlannerEvent[]> {
    return (await this.deps.events.list())
      .filter((event) => event.plannerId === this.plannerId)
      .sort((left, right) => left.date.localeCompare(right.date));
  }

  async create(input: PlannerEventInput): Promise<void> {
    await this.store(`event-${this.createId()}`, input);
  }

  async update(eventId: string, input: PlannerEventInput): Promise<void> {
    const event = await this.getOwn(eventId);
    const hasTasks = (await this.deps.tasks.list()).some((task) => task.eventId === eventId);
    if (hasTasks && input.clientId !== event.clientId) {
      throw new ValidationError("This event has tasks, so it must stay with the same client.");
    }
    await this.store(eventId, input);
  }

  async delete(eventId: string): Promise<void> {
    await this.getOwn(eventId);
    if ((await this.deps.tasks.list()).some((task) => task.eventId === eventId)) {
      throw new ValidationError("Delete this event's tasks first.");
    }
    await this.deps.events.delete(eventId);
  }

  private async getOwn(eventId: string): Promise<PlannerEvent> {
    const event = await this.deps.events.getById(eventId);
    if (!event) throw new ValidationError("That event no longer exists.");
    if (event.plannerId !== this.plannerId) throw new AccessDeniedError();
    return event;
  }

  private async store(id: string, input: PlannerEventInput): Promise<void> {
    const client = await this.deps.clients.getById(input.clientId);
    if (!client || client.plannerId !== this.plannerId) throw new ValidationError("Choose one of your own clients.");
    const name = requiredText(input.name, "Event name", 120);
    const date = validDate(input.date, "Event date");
    const duplicate = (await this.list()).some((event) => event.id !== id && event.clientId === client.id &&
      event.date === date && event.name.toLowerCase() === name.toLowerCase());
    if (duplicate) throw new ValidationError("This client already has that event on the same date.");
    await this.deps.events.save({
      id,
      plannerId: this.plannerId,
      clientId: client.id,
      coupleId: client.coupleId,
      name,
      date,
      venue: requiredText(input.venue, "Venue", 120),
      city: requiredText(input.city, "City", 80),
      status: oneOf(input.status, eventStatuses, "event status"),
    });
  }
}

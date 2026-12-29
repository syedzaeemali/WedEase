import type { Identity } from "../../features/auth/model.ts";
import {
  taskPriorities, taskStatuses,
  type Client, type PlannerEvent, type PlannerTask, type PlannerTaskInput, type PlannerTaskStatus,
} from "../../features/planner/model.ts";
import { limitedText, oneOf, requiredText, validDate, ValidationError } from "../../lib/validation.ts";
import type { CollectionRepository, ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireRole } from "../auth/access-policy.ts";

type Dependencies = {
  tasks: CollectionRepository<PlannerTask>;
  clients: ReadRepository<Client>;
  events: ReadRepository<PlannerEvent>;
  createId?: () => string;
};

export class PlannerTaskService {
  private readonly plannerId: string;
  private readonly deps: Dependencies;
  private readonly createId: () => string;

  constructor(identity: Identity, deps: Dependencies) {
    requireRole(identity, "planner");
    this.plannerId = identity.id;
    this.deps = deps;
    this.createId = deps.createId ?? (() => crypto.randomUUID());
  }

  async list(): Promise<PlannerTask[]> {
    return (await this.deps.tasks.list())
      .filter((task) => task.plannerId === this.plannerId)
      .sort((left, right) => left.dueDate.localeCompare(right.dueDate));
  }

  async create(input: PlannerTaskInput): Promise<void> {
    await this.store(`task-${this.createId()}`, input);
  }

  async update(taskId: string, input: PlannerTaskInput): Promise<void> {
    await this.getOwn(taskId);
    await this.store(taskId, input);
  }

  async setStatus(taskId: string, status: PlannerTaskStatus): Promise<void> {
    const task = await this.getOwn(taskId);
    await this.deps.tasks.save({ ...task, status: oneOf(status, taskStatuses, "task status") });
  }

  async delete(taskId: string): Promise<void> {
    await this.getOwn(taskId);
    await this.deps.tasks.delete(taskId);
  }

  private async getOwn(taskId: string): Promise<PlannerTask> {
    const task = await this.deps.tasks.getById(taskId);
    if (!task) throw new ValidationError("That task no longer exists.");
    if (task.plannerId !== this.plannerId) throw new AccessDeniedError();
    return task;
  }

  private async store(id: string, input: PlannerTaskInput): Promise<void> {
    const client = await this.deps.clients.getById(input.clientId);
    if (!client || client.plannerId !== this.plannerId) throw new ValidationError("Choose one of your own clients.");
    const event = input.eventId ? await this.deps.events.getById(input.eventId) : null;
    if (input.eventId && event?.clientId !== client.id) throw new ValidationError("Choose an event that belongs to this client.");
    await this.deps.tasks.save({
      id,
      plannerId: this.plannerId,
      clientId: client.id,
      eventId: event?.id ?? null,
      title: requiredText(input.title, "Task title", 120),
      description: limitedText(input.description, "Task description", 600),
      dueDate: validDate(input.dueDate, "Due date"),
      priority: oneOf(input.priority, taskPriorities, "priority"),
      status: oneOf(input.status, taskStatuses, "task status"),
    });
  }
}

import type { Identity } from "../../domain/auth.ts";
import { openStatuses } from "../../domain/booking.ts";
import { canMove, type Lifecycle } from "../../domain/lifecycle.ts";
import { getTaskStatus, taskPriorities, type Task, type TaskInput, type TaskStatus, type Wedding, type SavedTaskStatus } from "../../domain/wedding.ts";
import { AccessDeniedError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { oneOf, requiredText, validDate, ValidationError } from "../../lib/validation.ts";
import { canManageWedding, requireVendorId, requireWedding } from "../auth/access-policy.ts";
import { today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";
import { createTemplateTasks, type TaskTemplate } from "./task-template-factory.ts";

export type TaskView = Task & { shownStatus: TaskStatus };
export type VendorTask = TaskView & { coupleNames: string };

const taskLifecycle: Lifecycle<TaskStatus> = { Open: ["In progress", "Done"], "In progress": ["Done", "Open"], Blocked: [], Done: ["Open"] };

/** One task list for the couple, the planner and the vendors who were given a task. */
export class TaskService {
  private readonly identity: Identity;
  private readonly deps: Needs<"weddings" | "events" | "tasks" | "bookings">;
  private readonly templates: TaskTemplate[];

  constructor(identity: Identity, deps: Needs<"weddings" | "events" | "tasks" | "bookings">, templates: TaskTemplate[] = []) {
    this.identity = identity;
    this.deps = deps;
    this.templates = templates;
  }

  async list(weddingId: string): Promise<TaskView[]> {
    await requireWedding(this.deps.weddings, this.identity, weddingId);
    return this.view(weddingId);
  }

  async listForVendor(): Promise<VendorTask[]> {
    const vendorId = requireVendorId(this.identity);
    const weddings = await this.deps.weddings.list();
    const views = await Promise.all(weddings.map(async (wedding) =>
      (await this.view(wedding.id)).filter((task) => task.assignee === vendorId).map((task) => ({ ...task, coupleNames: wedding.coupleNames }))));
    return views.flat();
  }

  listTemplateTypes(): Promise<string[]> {
    return Promise.resolve(this.templates.map((template) => template.eventType));
  }

  async add(weddingId: string, input: TaskInput): Promise<void> {
    const wedding = await requireWedding(this.deps.weddings, this.identity, weddingId);
    const [tasks, events] = await Promise.all([this.view(weddingId), this.deps.events.list()]);
    if (input.eventId && !events.some((event) => event.id === input.eventId && event.weddingId === weddingId)) throw new NotFoundError("event");
    const dependencyIds = [...new Set(input.dependencyIds)];
    if (dependencyIds.some((id) => !tasks.some((task) => task.id === id))) throw new NotFoundError("task this one depends on");
    await this.assertAssignee(wedding, input.assignee);
    const task: Task = {
      id: `task-${this.deps.createId()}`, weddingId, title: requiredText(input.title, "Task name", 120), eventId: input.eventId,
      deadline: input.deadline ? validDate(input.deadline, "Deadline") : null, priority: oneOf(input.priority, taskPriorities, "priority"),
      assignee: input.assignee, dependencyIds, status: "Open",
    };
    await this.deps.tasks.save(task);
    await this.deps.bus.publish({ type: "task.assigned", task, wedding });
  }

  async update(taskId: string, input: Pick<TaskInput, "title" | "deadline" | "priority">): Promise<void> {
    const { task, wedding } = await this.find(taskId);
    if (!canManageWedding(this.identity, wedding)) throw new AccessDeniedError();
    await this.deps.tasks.save({
      ...task, title: requiredText(input.title, "Task name", 120), deadline: input.deadline ? validDate(input.deadline, "Deadline") : null,
      priority: oneOf(input.priority, taskPriorities, "priority"),
    });
  }

  async applyTemplate(eventId: string): Promise<void> {
    const event = await this.deps.events.getById(eventId);
    if (!event) throw new NotFoundError("event");
    await requireWedding(this.deps.weddings, this.identity, event.weddingId);
    const template = this.templates.find((item) => item.eventType.toLowerCase() === event.name.trim().toLowerCase());
    if (!template) throw new ValidationError(`There is no task template for ${event.name}. Templates exist for ${this.templates.map((item) => item.eventType).join(", ")}.`);
    const titles = new Set(template.tasks.map((item) => item.title));
    if ((await this.deps.tasks.list()).some((task) => task.eventId === eventId && titles.has(task.title))) throw new ConflictError(`${event.name} already has tasks from a template.`);
    for (const task of createTemplateTasks(event, template, this.deps.createId, today(this.deps.clock))) await this.deps.tasks.save(task);
  }

  async assign(taskId: string, assignee: string): Promise<void> {
    const { task, wedding } = await this.find(taskId);
    if (!canManageWedding(this.identity, wedding)) throw new AccessDeniedError();
    await this.assertAssignee(wedding, assignee);
    const next = { ...task, assignee };
    await this.deps.tasks.save(next);
    await this.deps.bus.publish({ type: "task.assigned", task: next, wedding });
  }

  async setStatus(taskId: string, status: SavedTaskStatus): Promise<void> {
    const { task, wedding } = await this.find(taskId);
    const isAssignedVendor = this.identity.role === "vendor" && task.assignee === this.identity.vendorId;
    if (!canManageWedding(this.identity, wedding) && !isAssignedVendor) throw new AccessDeniedError();
    const tasks = (await this.deps.tasks.list()).filter((item) => item.weddingId === wedding.id);
    const current = getTaskStatus(task, tasks);
    if (current === "Blocked") throw new ConflictError("Finish the tasks this one depends on first.");
    if (!canMove(taskLifecycle, current, status)) throw new ConflictError(`A task cannot change from "${current}" to "${status}".`);
    if (current === "Done" && tasks.some((item) => item.dependencyIds.includes(taskId) && item.status !== "Open")) {
      throw new ConflictError("Reopen the tasks that depend on this one first.");
    }
    await this.deps.tasks.save({ ...task, status });
  }

  async delete(taskId: string): Promise<void> {
    const { wedding } = await this.find(taskId);
    if (!canManageWedding(this.identity, wedding)) throw new AccessDeniedError();
    for (const other of (await this.deps.tasks.list()).filter((item) => item.dependencyIds.includes(taskId))) {
      await this.deps.tasks.save({ ...other, dependencyIds: other.dependencyIds.filter((id) => id !== taskId) });
    }
    await this.deps.tasks.delete(taskId);
  }

  private async view(weddingId: string): Promise<TaskView[]> {
    const tasks = (await this.deps.tasks.list()).filter((task) => task.weddingId === weddingId);
    return tasks.map((task) => ({ ...task, shownStatus: getTaskStatus(task, tasks) }))
      .sort((left, right) => (left.deadline ?? "9999").localeCompare(right.deadline ?? "9999"));
  }

  /** A vendor can be given work only while they have an open booking in this wedding. */
  private async assertAssignee(wedding: Wedding, assignee: string): Promise<void> {
    if (assignee === "couple" || (assignee === "planner" && wedding.plannerId)) return;
    const booked = (await this.deps.bookings.list()).some((booking) => booking.weddingId === wedding.id && booking.vendorId === assignee && openStatuses.includes(booking.status));
    if (!booked) throw new ValidationError("Assign the task to the couple, the planner or a vendor booked for this wedding.");
  }

  private async find(taskId: string): Promise<{ task: Task; wedding: Wedding }> {
    const task = await this.deps.tasks.getById(taskId);
    const wedding = task ? await this.deps.weddings.getById(task.weddingId) : null;
    if (!task || !wedding) throw new NotFoundError("task");
    return { task, wedding };
  }
}

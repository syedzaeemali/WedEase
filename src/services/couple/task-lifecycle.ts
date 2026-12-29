import type { TaskStatus } from "../../features/couple/model.ts";
import { PlanningValidationError } from "./planning-errors.ts";

export type TaskAction = "start" | "complete" | "reopen";

interface TaskState {
  readonly name: TaskStatus;
  transition(action: TaskAction): TaskStatus;
}

class OpenTaskState implements TaskState {
  readonly name = "Open" as const;
  transition(action: TaskAction): TaskStatus {
    if (action === "start") return "In Progress";
    if (action === "complete") return "Done";
    throw new PlanningValidationError("An open task cannot be reopened.");
  }
}

class InProgressTaskState implements TaskState {
  readonly name = "In Progress" as const;
  transition(action: TaskAction): TaskStatus {
    if (action === "start") return "In Progress";
    if (action === "complete") return "Done";
    return "Open";
  }
}

class BlockedTaskState implements TaskState {
  readonly name = "Blocked" as const;
  transition(): TaskStatus {
    throw new PlanningValidationError("Complete this task's dependencies before starting or completing it.");
  }
}

class DoneTaskState implements TaskState {
  readonly name = "Done" as const;
  transition(action: TaskAction): TaskStatus {
    if (action === "reopen") return "Open";
    throw new PlanningValidationError("A completed task must be reopened before it can change state.");
  }
}

export class TaskLifecycle {
  private readonly states = new Map<TaskStatus, TaskState>([
    ["Open", new OpenTaskState()],
    ["In Progress", new InProgressTaskState()],
    ["Blocked", new BlockedTaskState()],
    ["Done", new DoneTaskState()],
  ]);

  transition(current: TaskStatus, action: TaskAction): TaskStatus {
    const state = this.states.get(current);
    if (!state) throw new PlanningValidationError("The task is in an unsupported state.");
    return state.transition(action);
  }
}

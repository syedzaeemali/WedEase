import { Badge } from "@/components/ui/feedback";
import { describeDueDate } from "@/lib/dates";
import type { EventStatus, PlannerTask, TaskPriority } from "../model";

const eventTone = { planning: "warning", confirmed: "good", completed: "info", cancelled: "neutral" } as const;
const priorityTone = { low: "neutral", medium: "warning", high: "bad" } as const;

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <Badge tone={eventTone[status]}>{status}</Badge>;
}

export function PriorityBadge({ priority }: { priority: TaskPriority }) {
  return <Badge tone={priorityTone[priority]}>{priority} priority</Badge>;
}

export function DueBadge({ task, today }: { task: PlannerTask; today: string }) {
  if (task.status === "done") return <Badge tone="good">Done</Badge>;
  return <Badge tone={task.dueDate < today ? "bad" : "info"}>{describeDueDate(task.dueDate, today)}</Badge>;
}

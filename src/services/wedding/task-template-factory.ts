import type { Task, WeddingEvent } from "../../domain/wedding.ts";
import { addDays } from "../../lib/dates.ts";

export type TaskTemplate = {
  eventType: string;
  tasks: { templateId: string; title: string; daysBeforeEvent: number; dependsOnTemplateIds: string[] }[];
};

/** Simple Factory: turns a template into linked tasks with deadlines counted back from the event. */
export function createTemplateTasks(event: WeddingEvent, template: TaskTemplate, createId: () => string, today: string): Task[] {
  const ids = new Map(template.tasks.map((item) => [item.templateId, `task-${createId()}`]));
  return template.tasks.map((item) => {
    const deadline = addDays(event.date, -item.daysBeforeEvent);
    return {
      id: ids.get(item.templateId)!, weddingId: event.weddingId, title: item.title, eventId: event.id,
      deadline: deadline < today ? today : deadline, priority: "medium", assignee: "couple", status: "Open",
      dependencyIds: item.dependsOnTemplateIds.map((templateId) => {
        const id = ids.get(templateId);
        if (!id) throw new Error(`Task template dependency "${templateId}" was not found.`);
        return id;
      }),
    };
  });
}

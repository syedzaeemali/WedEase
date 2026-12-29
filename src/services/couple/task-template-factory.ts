import type { Task, WeddingEvent } from "../../features/couple/model.ts";

export type TaskTemplateEntry = {
  templateId: string;
  title: string;
  daysBeforeEvent: number;
  dependsOnTemplateIds: string[];
};

export type TaskTemplate = {
  eventType: string;
  tasks: TaskTemplateEntry[];
};

export class TaskTemplateFactory {
  create(event: WeddingEvent, template: TaskTemplate, createId: () => string): Task[] {
    const ids = new Map(template.tasks.map((item) => [item.templateId, createId()]));
    return template.tasks.map((item) => {
      const deadline = new Date(`${event.date}T12:00:00.000Z`);
      deadline.setUTCDate(deadline.getUTCDate() - item.daysBeforeEvent);
      const dependencyIds = item.dependsOnTemplateIds.map((templateId) => {
        const dependencyId = ids.get(templateId);
        if (!dependencyId) throw new Error(`Task template dependency "${templateId}" was not found.`);
        return dependencyId;
      });
      return {
        id: ids.get(item.templateId)!,
        title: item.title,
        done: false,
        status: "Open",
        eventId: event.id,
        deadline: deadline.toISOString().slice(0, 10),
        dependencyIds,
        templateId: item.templateId,
      };
    });
  }
}

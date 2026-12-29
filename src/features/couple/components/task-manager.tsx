"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import { getTaskStatus, type Task, type TaskDetails, type WeddingEvent } from "../model";
import { daysBetween, describeDueDate, localToday } from "@/lib/dates";
import type { TaskTemplate } from "@/services/couple/task-template-factory";
import type { TaskAction } from "@/services/couple/task-lifecycle";

type TaskManagerProps = {
  tasks: Task[];
  events: WeddingEvent[];
  templates: TaskTemplate[];
  isBusy: boolean;
  onAddTask: (title: string, details: TaskDetails) => Promise<boolean>;
  onApplyTemplate: (eventId: string) => Promise<boolean>;
  onTransitionTask: (taskId: string, action: TaskAction) => Promise<boolean>;
  onDeleteTask: (taskId: string) => Promise<boolean>;
};

const blankTask = { title: "", eventId: "", deadline: "", dependencyIds: [] as string[] };

export function TaskManager({
  tasks,
  events,
  templates,
  isBusy,
  onAddTask,
  onApplyTemplate,
  onTransitionTask,
  onDeleteTask,
}: TaskManagerProps) {
  const [draft, setDraft] = useState(blankTask);
  const [templateEventId, setTemplateEventId] = useState("");
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visibleTasks = tasks.filter((task) => task.title.toLowerCase().includes(query));
  const today = localToday();
  const reminders = useMemo(() => tasks
    .filter((task) => !task.done && task.deadline)
    .map((task) => ({ task, days: daysBetween(today, task.deadline!) }))
    .filter(({ days }) => days <= 7)
    .sort((left, right) => left.days - right.days), [tasks, today]);

  const selectedEvent = events.find((event) => event.id === templateEventId);
  const selectedTemplate = templates.find((template) =>
    template.eventType.toLowerCase() === selectedEvent?.name.trim().toLowerCase());

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onAddTask(draft.title, {
      eventId: draft.eventId || null,
      deadline: draft.deadline || null,
      dependencyIds: draft.dependencyIds,
    });
    if (saved) setDraft(blankTask);
  }

  function toggleDependency(dependencyId: string) {
    const dependencyIds = draft.dependencyIds.includes(dependencyId)
      ? draft.dependencyIds.filter((id) => id !== dependencyId)
      : [...draft.dependencyIds, dependencyId];
    setDraft({ ...draft, dependencyIds });
  }

  return (
    <div className="space-y-6">
      {reminders.length > 0 && (
        <section aria-label="Task reminders" className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h3 className="font-bold text-amber-950">Task reminders</h3>
          <ul className="mt-2 space-y-1 text-sm text-amber-900">
            {reminders.slice(0, 5).map(({ task }) => (
              <li key={task.id}>
                <b>{task.title}</b>{" — "}
                {describeDueDate(task.deadline!, today)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Panel title="Create tasks from an event template">
        <p className="mb-4 text-sm text-gray-600">Templates create event-linked tasks with deadlines calculated from the event date and prerequisite links.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid min-w-60 gap-1 text-sm font-semibold">
            Event
            <select value={templateEventId} onChange={(event) => setTemplateEventId(event.target.value)} className="rounded-xl border border-[#E5D8ED] bg-white p-3">
              <option value="">Choose an event</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.name} · {event.date}</option>)}
            </select>
          </label>
          <button
            type="button"
            disabled={isBusy || !selectedTemplate}
            onClick={() => { if (templateEventId) void onApplyTemplate(templateEventId); }}
            className="rounded-xl bg-[#51265F] px-5 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Apply {selectedTemplate?.eventType ?? "event"} template
          </button>
        </div>
        {!selectedTemplate && templateEventId && <p className="mt-3 text-sm text-amber-800">No template is available for this event name; you can still add tasks manually.</p>}
      </Panel>

      <Panel title="Add a task">
        <form onSubmit={(event) => void submitTask(event)} className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-sm font-semibold md:col-span-2">
            Task name
            <input required maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="For example, confirm the menu" className="rounded-xl border border-[#E5D8ED] p-3 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Event (optional)
            <select value={draft.eventId} onChange={(event) => setDraft({ ...draft, eventId: event.target.value })} className="rounded-xl border border-[#E5D8ED] bg-white p-3 font-normal">
              <option value="">General wedding task</option>
              {events.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Deadline (optional)
            <input type="date" value={draft.deadline} onChange={(event) => setDraft({ ...draft, deadline: event.target.value })} className="rounded-xl border border-[#E5D8ED] p-3 font-normal" />
          </label>
          {tasks.length > 0 && (
            <fieldset className="rounded-xl border border-[#E9DDEF] p-3 md:col-span-2">
              <legend className="px-1 text-sm font-semibold">Must be completed first (optional)</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {tasks.map((task) => (
                  <label key={task.id} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" checked={draft.dependencyIds.includes(task.id)} onChange={() => toggleDependency(task.id)} className="mt-1 accent-[#8951A3]" />
                    <span>{task.title}{task.done ? " · complete" : ""}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <button disabled={isBusy} className="w-fit rounded-xl bg-[#51265F] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Add task</button>
        </form>
      </Panel>

      <Panel title="Wedding checklist">
        <p className="mb-4 text-sm text-gray-600">Tasks stay blocked until their prerequisite tasks are complete.</p>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search tasks" placeholder="Search tasks…" className="mb-4 w-full rounded-xl border border-[#E5D8ED] bg-white px-4 py-3 text-sm sm:w-72" />
        {tasks.length === 0 ? <p className="text-sm text-gray-500">No tasks yet. Add one or apply an event template.</p> : visibleTasks.length === 0 ? <p className="text-sm text-gray-500">No tasks match your search.</p> : (
          <ul className="space-y-3">
            {visibleTasks.map((task) => {
              const status = getTaskStatus(task, tasks);
              const event = events.find((item) => item.id === task.eventId);
              const dependencies = (task.dependencyIds ?? []).map((id) => tasks.find((item) => item.id === id)?.title).filter(Boolean);
              return (
                <li key={task.id} className="rounded-xl border border-[#E9DDEF] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className={`font-semibold ${task.done ? "text-gray-600 line-through" : "text-[#30243A]"}`}>{task.title}</h4>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${status === "Blocked" ? "bg-rose-100 text-rose-800" : status === "Done" ? "bg-emerald-100 text-emerald-800" : status === "In Progress" ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-700"}`}>{status}</span>
                      </div>
                      <p className="mt-1 text-xs text-gray-500">{event ? `${event.name} · ` : "General task · "}{task.deadline ? `Due ${task.deadline}` : "No deadline"}</p>
                      {dependencies.length > 0 && <p className="mt-2 text-xs text-gray-600">Depends on: {dependencies.join(", ")}</p>}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {!task.done && status === "Open" && <button type="button" disabled={isBusy} onClick={() => void onTransitionTask(task.id, "start")} className="rounded-lg border border-[#B68AD0] px-3 py-2 text-xs font-semibold text-[#51265F] disabled:opacity-50">Start</button>}
                      <button type="button" disabled={isBusy || status === "Blocked"} onClick={() => void onTransitionTask(task.id, task.done ? "reopen" : "complete")} className="rounded-lg border border-[#B68AD0] px-3 py-2 text-xs font-semibold text-[#51265F] disabled:cursor-not-allowed disabled:opacity-40">{task.done ? "Reopen" : "Complete"}</button>
                      <button type="button" disabled={isBusy} onClick={() => void onDeleteTask(task.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50">Delete</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}

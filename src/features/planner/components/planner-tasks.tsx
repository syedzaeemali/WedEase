"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { localToday } from "@/lib/dates";
import { taskPriorities, taskStatuses, type PlannerTask, type PlannerTaskInput, type PlannerTaskStatus, type TaskPriority } from "../model";
import { usePlannerData } from "../use-planner-portal";
import { DueBadge, PriorityBadge } from "./planner-badges";

const blankTask: PlannerTaskInput = { clientId: "", eventId: null, title: "", description: "", dueDate: "", priority: "medium", status: "to do" };
type TaskFilter = "all" | "overdue" | PlannerTaskStatus;

export function PlannerTasks() {
  const { portal, data, error } = usePlannerData();
  const action = useAction();
  const [draft, setDraft] = useState(blankTask);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<TaskFilter>("all");
  const update = (changes: Partial<PlannerTaskInput>) => setDraft((current) => ({ ...current, ...changes }));

  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  const today = localToday();
  const visible = data.tasks.filter((task) => filter === "all" ||
    (filter === "overdue" ? task.status !== "done" && task.dueDate < today : task.status === filter));

  function edit({ id, clientId, eventId, title, description, dueDate, priority, status }: PlannerTask) {
    setEditingId(id);
    setDraft({ clientId, eventId, title, description, dueDate, priority, status });
  }

  function reset() {
    setEditingId(null);
    setDraft(blankTask);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await action.run(
      () => editingId ? portal.tasks.update(editingId, draft) : portal.tasks.create(draft),
      editingId ? "Task updated." : "Task added.",
    );
    if (saved) reset();
  }

  async function remove(task: PlannerTask) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    if (await action.run(() => portal.tasks.delete(task.id), "Task deleted.") && editingId === task.id) reset();
  }

  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title={editingId ? "Edit task" : "Add a task"}>
        {data.clients.length === 0 ? <EmptyState>Add a client before creating tasks.</EmptyState> : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Task title"><input required maxLength={120} value={draft.title} onChange={(event) => update({ title: event.target.value })} className={inputClass} /></Field>
            <Field label="Client">
              <select required value={draft.clientId} onChange={(event) => update({ clientId: event.target.value, eventId: null })} className={inputClass}>
                <option value="">Choose a client</option>
                {data.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
              </select>
            </Field>
            <Field label="Event (optional)">
              <select value={draft.eventId ?? ""} onChange={(event) => update({ eventId: event.target.value || null })} className={inputClass}>
                <option value="">No event</option>
                {data.events.filter((event) => event.clientId === draft.clientId).map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
              </select>
            </Field>
            <Field label="Due date"><input required type="date" value={draft.dueDate} onChange={(event) => update({ dueDate: event.target.value })} className={inputClass} /></Field>
            <Field label="Priority">
              <select value={draft.priority} onChange={(event) => update({ priority: event.target.value as TaskPriority })} className={`${inputClass} capitalize`}>
                {taskPriorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select value={draft.status} onChange={(event) => update({ status: event.target.value as PlannerTaskStatus })} className={`${inputClass} capitalize`}>
                {taskStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </Field>
            <Field label="Description (optional)" className="sm:col-span-2 xl:col-span-3"><textarea rows={2} maxLength={600} value={draft.description} onChange={(event) => update({ description: event.target.value })} className={inputClass} /></Field>
            <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-3">
              <Button type="submit" disabled={action.isBusy}>{editingId ? "Save task" : "Add task"}</Button>
              {editingId && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}
            </div>
          </form>
        )}
      </Panel>
      <Panel title="Tasks">
        <Field label="Show" className="mb-4 sm:w-60">
          <select value={filter} onChange={(event) => setFilter(event.target.value as TaskFilter)} className={`${inputClass} capitalize`}>
            {["all", "overdue", ...taskStatuses].map((item) => <option key={item}>{item}</option>)}
          </select>
        </Field>
        {visible.length === 0 ? <EmptyState>{data.tasks.length === 0 ? "No tasks yet." : "No tasks match this filter."}</EmptyState> : (
          <ul className="space-y-3">
            {visible.map((task) => (
              <li key={task.id} className="rounded-xl border border-line p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="mr-auto break-words font-bold text-brand">{task.title}</h3>
                  <PriorityBadge priority={task.priority} />
                  {task.status !== "done" && <Badge>{task.status}</Badge>}
                  <DueBadge task={task} today={today} />
                </div>
                <p className="mt-1 text-xs text-gray-600">
                  {data.clients.find((client) => client.id === task.clientId)?.name} · {data.events.find((event) => event.id === task.eventId)?.name ?? "No event"} · due {task.dueDate}
                </p>
                {task.description && <p className="mt-2 break-words">{task.description}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button small disabled={action.isBusy} aria-label={`${task.status === "done" ? "Reopen" : "Complete"} ${task.title}`}
                    onClick={() => void action.run(() => portal.tasks.setStatus(task.id, task.status === "done" ? "to do" : "done"), "Task status updated.")}>
                    {task.status === "done" ? "Reopen" : "Complete"}
                  </Button>
                  <Button small variant="secondary" aria-label={`Edit ${task.title}`} onClick={() => edit(task)}>Edit</Button>
                  <Button small variant="danger" disabled={action.isBusy} aria-label={`Delete ${task.title}`} onClick={() => void remove(task)}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextField, useForm, type Option } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { taskPriorities, type SavedTaskStatus, type TaskPriority, type TaskStatus, type WeddingEvent } from "@/domain/wedding";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { describeDueDate } from "@/lib/dates";
import type { TaskService, TaskView } from "@/services/wedding/task-service";

const tones: Record<TaskStatus, "neutral" | "good" | "warning" | "info"> = { Open: "neutral", "In progress": "info", Blocked: "warning", Done: "good" };
export const TaskStatusBadge = ({ status }: { status: TaskStatus }) => <Badge tone={tones[status]}>{status}</Badge>;

/** Start, finish and reopen. Shared with the vendor's task page. */
export function TaskButtons({ task, isBusy, onChange }: { task: TaskView; isBusy: boolean; onChange: (status: SavedTaskStatus) => void }) {
  const button = (status: SavedTaskStatus, text: string) => <Button small variant="secondary" disabled={isBusy} aria-label={`${text} ${task.title}`} onClick={() => onChange(status)}>{text}</Button>;
  if (task.shownStatus === "Blocked") return null;
  if (task.shownStatus === "Done") return button("Open", "Reopen");
  return <>{task.shownStatus === "Open" && button("In progress", "Start")}{button("Done", "Finish")}</>;
}

const blank = { title: "", eventId: "", deadline: "", priority: "medium", assignee: "couple", dependencyIds: [] as string[] };
type Props = { weddingId: string; events: WeddingEvent[]; service: TaskService; assignees: Option[] };

/** Used by the couple and by their planner, on the same saved tasks. */
export function TaskManager({ weddingId, events, service, assignees }: Props) {
  const today = useToday();
  const load = useCallback(() => service.list(weddingId), [service, weddingId]);
  const state = useLiveData(load);
  const loadTemplates = useCallback(() => service.listTemplateTypes(), [service]);
  const { data: templates } = useLiveData(loadTemplates);
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [templateEvent, setTemplateEvent] = useState("");
  const withTemplate = events.filter((event) => templates?.some((type) => type.toLowerCase() === event.name.trim().toLowerCase()));

  const submit = onSubmit(async () => {
    const input = { ...values, eventId: values.eventId || null, deadline: values.deadline || null, priority: values.priority as TaskPriority };
    if (await action.run(() => service.add(weddingId, input), "Task added.")) setValues(blank);
  });

  return (
    <Loaded state={state}>{(tasks) => (
      <>
        <Messages error={action.error} notice={action.notice} />
        <Panel title="Start from a template">
          <p className="mb-3 text-sm text-gray-600">Adds the usual tasks for an event, already linked and with deadlines. Templates exist for {templates?.join(", ")}.</p>
          <div className="flex flex-wrap items-end gap-3">
            <SelectField label="Event" className="min-w-52" value={templateEvent} onChange={setTemplateEvent} options={[{ value: "", label: "Choose an event" }, ...withTemplate.map((event) => ({ value: event.id, label: event.name }))]} />
            <Button disabled={!templateEvent || action.isBusy} onClick={() => void action.run(() => service.applyTemplate(templateEvent), "Template tasks added.")}>Add template tasks</Button>
          </div>
        </Panel>
        <Panel title="Add a task">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <TextField label="Task" required maxLength={120} value={values.title} onChange={set("title")} />
            <TextField label="Deadline (optional)" type="date" min={today} value={values.deadline} onChange={set("deadline")} />
            <SelectField label="Event" value={values.eventId} onChange={set("eventId")} options={[{ value: "", label: "General" }, ...events.map((event) => ({ value: event.id, label: event.name }))]} />
            <SelectField label="Priority" value={values.priority} onChange={set("priority")} options={taskPriorities} />
            <SelectField label="Who does it" value={values.assignee} onChange={set("assignee")} options={assignees} />
            <SelectField label="Must wait for (optional)" value={values.dependencyIds[0] ?? ""} onChange={(id) => set("dependencyIds")(id ? [id] : [])}
              options={[{ value: "", label: "Nothing" }, ...tasks.map((task) => ({ value: task.id, label: task.title }))]} />
            <div className="sm:col-span-2 lg:col-span-3"><Button type="submit" disabled={action.isBusy}>Add task</Button></div>
          </form>
        </Panel>
        <Panel title="Tasks">
          {tasks.length === 0 ? <EmptyState>No tasks yet.</EmptyState> : (
            <ul className="divide-y divide-line">{tasks.map((task) => {
              const waitingFor = tasks.filter((other) => task.dependencyIds.includes(other.id) && other.status !== "Done").map((other) => other.title);
              const late = task.deadline !== null && task.deadline < today && task.shownStatus !== "Done";
              return (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-semibold">{task.title}</p>
                    <p className={`text-xs ${late ? "font-semibold text-rose-700" : "text-gray-600"}`}>
                      {[events.find((event) => event.id === task.eventId)?.name ?? "General", `${task.priority} priority`, task.deadline && (task.shownStatus === "Done" ? `Due ${task.deadline}` : describeDueDate(task.deadline, today))].filter(Boolean).join(" · ")}
                    </p>
                    {waitingFor.length > 0 && <p className="text-xs text-amber-900">Waiting for: {waitingFor.join(", ")}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <TaskStatusBadge status={task.shownStatus} />
                    <select aria-label={`Who does ${task.title}`} value={task.assignee} disabled={action.isBusy} className="rounded-lg border border-line bg-white p-2 text-xs"
                      onChange={(event) => { const next = event.target.value; void action.run(() => service.assign(task.id, next), "Task assigned."); }}>
                      {(assignees.some((option) => typeof option !== "string" && option.value === task.assignee) ? assignees : [...assignees, { value: task.assignee, label: "No longer booked" }])
                        .map((option) => typeof option === "string" ? <option key={option}>{option}</option> : <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <TaskButtons task={task} isBusy={action.isBusy} onChange={(status) => void action.run(() => service.setStatus(task.id, status), "Task updated.")} />
                    <Button small variant="secondary" aria-label={`Edit ${task.title}`} onClick={() => setEditingId(editingId === task.id ? null : task.id)}>{editingId === task.id ? "Close" : "Edit"}</Button>
                    <ConfirmButton small aria-label={`Delete ${task.title}`} disabled={action.isBusy} question={`Delete "${task.title}"?`} onConfirm={() => void action.run(() => service.delete(task.id), "Task deleted.")}>Delete</ConfirmButton>
                  </div>
                  {editingId === task.id && <TaskEditForm task={task} isBusy={action.isBusy} onSave={(input) => void action.run(() => service.update(task.id, input), "Task updated.").then((done) => { if (done) setEditingId(null); })} />}
                </li>
              );
            })}</ul>
          )}
        </Panel>
      </>
    )}</Loaded>
  );
}

function TaskEditForm({ task, isBusy, onSave }: { task: TaskView; isBusy: boolean; onSave: (input: { title: string; deadline: string | null; priority: TaskPriority }) => void }) {
  const { values, set, onSubmit } = useForm({ title: task.title, deadline: task.deadline ?? "", priority: task.priority });
  return (
    <form onSubmit={onSubmit(() => onSave({ ...values, deadline: values.deadline || null }))} className="grid w-full items-end gap-4 rounded-xl bg-surface p-4 sm:grid-cols-4">
      <TextField label="Task name" required maxLength={120} value={values.title} onChange={set("title")} />
      <TextField label="New deadline" type="date" value={values.deadline} onChange={set("deadline")} />
      <SelectField label="New priority" value={values.priority} onChange={(priority) => set("priority")(priority as TaskPriority)} options={taskPriorities} />
      <div><Button type="submit" disabled={isBusy}>Save task</Button></div>
    </form>
  );
}

/** The couple, their planner if there is one, and each vendor with an open booking. */
export function assigneeOptions(hasPlanner: boolean, bookings: { vendorId: string; vendorName: string; status: string }[]): Option[] {
  const vendors = new Map(bookings.filter((booking) => !["declined", "cancelled", "completed"].includes(booking.status)).map((booking) => [booking.vendorId, booking.vendorName]));
  return [{ value: "couple", label: "Couple" }, ...(hasPlanner ? [{ value: "planner", label: "Planner" }] : []), ...[...vendors].map(([value, label]) => ({ value, label }))];
}

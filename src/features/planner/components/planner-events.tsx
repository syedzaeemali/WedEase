"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { localToday } from "@/lib/dates";
import { eventStatuses, type EventStatus, type PlannerEvent, type PlannerEventInput } from "../model";
import { usePlannerData } from "../use-planner-portal";
import { DueBadge, EventStatusBadge } from "./planner-badges";

const blankEvent: PlannerEventInput = { clientId: "", name: "", date: "", venue: "", city: "", status: "planning" };

export function PlannerEvents() {
  const { portal, data, error } = usePlannerData();
  const action = useAction();
  const [draft, setDraft] = useState(blankEvent);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const update = (changes: Partial<PlannerEventInput>) => setDraft((current) => ({ ...current, ...changes }));

  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  const clientName = (clientId: string) => data.clients.find((client) => client.id === clientId)?.name ?? "Unknown client";
  const selected = data.events.find((event) => event.id === selectedId);

  function edit({ clientId, name, date, venue, city, status, id }: PlannerEvent) {
    setEditingId(id);
    setDraft({ clientId, name, date, venue, city, status });
  }

  function reset() {
    setEditingId(null);
    setDraft(blankEvent);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await action.run(
      () => editingId ? portal.events.update(editingId, draft) : portal.events.create(draft),
      editingId ? "Event updated." : "Event added.",
    );
    if (saved) reset();
  }

  async function remove(event: PlannerEvent) {
    if (!window.confirm(`Delete "${event.name}"? This cannot be undone.`)) return;
    if (await action.run(() => portal.events.delete(event.id), "Event deleted.") && editingId === event.id) reset();
  }

  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title={editingId ? "Edit event" : "Add an event"}>
        {data.clients.length === 0 ? <EmptyState>Add a client before planning an event.</EmptyState> : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Client">
              <select required value={draft.clientId} onChange={(event) => update({ clientId: event.target.value })} className={inputClass}>
                <option value="">Choose a client</option>
                {data.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
              </select>
            </Field>
            <Field label="Event name"><input required maxLength={120} value={draft.name} onChange={(event) => update({ name: event.target.value })} className={inputClass} /></Field>
            <Field label="Date"><input required type="date" value={draft.date} onChange={(event) => update({ date: event.target.value })} className={inputClass} /></Field>
            <Field label="Venue"><input required maxLength={120} value={draft.venue} onChange={(event) => update({ venue: event.target.value })} className={inputClass} /></Field>
            <Field label="City"><input required maxLength={80} value={draft.city} onChange={(event) => update({ city: event.target.value })} className={inputClass} /></Field>
            <Field label="Status">
              <select value={draft.status} onChange={(event) => update({ status: event.target.value as EventStatus })} className={`${inputClass} capitalize`}>
                {eventStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </Field>
            <div className="flex flex-wrap gap-3 sm:col-span-2 xl:col-span-3">
              <Button type="submit" disabled={action.isBusy}>{editingId ? "Save event" : "Add event"}</Button>
              {editingId && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}
            </div>
          </form>
        )}
      </Panel>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Events">
          {data.events.length === 0 ? <EmptyState>No events yet.</EmptyState> : (
            <ul className="space-y-3">
              {data.events.map((event) => (
                <li key={event.id} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 break-words text-sm"><h3 className="font-bold text-brand">{event.name}</h3><p>{clientName(event.clientId)}</p><p className="text-gray-600">{event.date} · {event.venue}, {event.city}</p></div>
                    <EventStatusBadge status={event.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button small variant="secondary" aria-pressed={selectedId === event.id} aria-label={`Details of ${event.name}`} onClick={() => setSelectedId(event.id)}>Details</Button>
                    <Button small variant="secondary" aria-label={`Edit ${event.name}`} onClick={() => edit(event)}>Edit</Button>
                    <Button small variant="danger" disabled={action.isBusy} aria-label={`Delete ${event.name}`} onClick={() => void remove(event)}>Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Event details">
          {!selected ? <EmptyState>Choose Details on an event to see it with its tasks.</EmptyState> : (
            <div className="space-y-4 text-sm">
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 [&_dt]:text-gray-600">
                <dt>Event</dt><dd className="font-bold">{selected.name}</dd>
                <dt>Client</dt><dd>{clientName(selected.clientId)}</dd>
                <dt>Date</dt><dd>{selected.date}</dd>
                <dt>Venue</dt><dd>{selected.venue}, {selected.city}</dd>
                <dt>Status</dt><dd><EventStatusBadge status={selected.status} /></dd>
              </dl>
              <h3 className="font-bold text-brand">Tasks</h3>
              {data.tasks.every((task) => task.eventId !== selected.id) && <EmptyState>No tasks linked to this event.</EmptyState>}
              <ul className="space-y-2">
                {data.tasks.filter((task) => task.eventId === selected.id).map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3"><span>{task.title}</span><DueBadge task={task} today={localToday()} /></li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

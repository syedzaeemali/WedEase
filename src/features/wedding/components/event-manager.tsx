"use client";

import { useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Messages } from "@/components/ui/feedback";
import { SelectField, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { eventStatuses, type EventStatus, type EventDetails } from "@/domain/wedding";
import { useAction } from "@/hooks/use-action";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import type { EventService } from "@/services/wedding/event-service";

const blank = { name: "", date: "", startTime: "18:00", endTime: "22:00", venue: "", city: "", guestCapacity: "100", tableCount: "10", seatsPerTable: "10", budget: "0" };

export const EventStatusBadge = ({ status }: { status: EventStatus }) => <Badge tone={status === "confirmed" ? "good" : status === "cancelled" ? "bad" : status === "completed" ? "neutral" : "warning"}>{status}</Badge>;

/** Used by the couple and by their planner, on the same saved events. */
export function EventManager({ weddingId, events, service }: { weddingId: string; events: EventDetails[]; service: EventService }) {
  const today = useToday();
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm(blank);
  const [editingId, setEditingId] = useState<string | null>(null);

  function edit(event: EventDetails) {
    setEditingId(event.id);
    setValues({
      name: event.name, date: event.date, startTime: event.startTime, endTime: event.endTime, venue: event.venue, city: event.city,
      guestCapacity: String(event.guestCapacity), tableCount: String(event.tableCount), seatsPerTable: String(event.seatsPerTable), budget: String(event.budget),
    });
  }
  const reset = () => { setEditingId(null); setValues(blank); };
  const submit = onSubmit(async () => {
    const input = { ...values, guestCapacity: Number(values.guestCapacity), tableCount: Number(values.tableCount), seatsPerTable: Number(values.seatsPerTable), budget: Number(values.budget) };
    if (await action.run(() => service.save(weddingId, input, editingId ?? undefined), editingId ? "Event updated." : "Event added.")) reset();
  });

  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title={editingId ? `Edit ${values.name}` : "Add an event"}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextField label="Event name" required placeholder="For example, Mehndi" value={values.name} onChange={set("name")} />
          <TextField label="Date" type="date" required min={editingId ? undefined : today} value={values.date} onChange={set("date")} />
          <TextField label="Start time" type="time" required value={values.startTime} onChange={set("startTime")} />
          <TextField label="End time" type="time" required value={values.endTime} onChange={set("endTime")} />
          <TextField label="Venue" required value={values.venue} onChange={set("venue")} />
          <TextField label="City" required value={values.city} onChange={set("city")} />
          <TextField label="Guest capacity" type="number" min={1} required value={values.guestCapacity} onChange={set("guestCapacity")} />
          <TextField label="Tables" type="number" min={1} required value={values.tableCount} onChange={set("tableCount")} />
          <TextField label="Seats per table" type="number" min={1} required value={values.seatsPerTable} onChange={set("seatsPerTable")} />
          <TextField label="Event budget (Rs.)" type="number" min={0} required value={values.budget} onChange={set("budget")} />
          <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-4">
            <Button type="submit" disabled={action.isBusy}>{editingId ? "Save event" : "Add event"}</Button>
            {editingId && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}
          </div>
        </form>
      </Panel>
      <Panel title="Events">
        {events.length === 0 ? <EmptyState>No events yet.</EmptyState> : (
          <ul className="grid gap-4 lg:grid-cols-2">{events.map((event) => (
            <li key={event.id} className="rounded-xl border border-line p-4 text-sm">
              <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-brand">{event.name}</h3><EventStatusBadge status={event.status} /></div>
              <p className="mt-1">{event.date}, {event.startTime} to {event.endTime}</p>
              <p className="text-gray-600">{event.venue}, {event.city}</p>
              <p className="mt-2 text-xs text-gray-600">Up to {event.guestCapacity} guests · {event.tableCount} tables of {event.seatsPerTable} · budget {formatMoney(event.budget)}</p>
              <div className="mt-4 flex flex-wrap items-end gap-2">
                <SelectField label="Status" className="w-40" value={event.status} options={eventStatuses} disabled={action.isBusy}
                  onChange={(status) => void action.run(() => service.setStatus(event.id, status as EventStatus), `${event.name} is now ${status}.`)} />
                <Button small variant="secondary" aria-label={`Edit ${event.name}`} onClick={() => edit(event)}>Edit</Button>
                <ConfirmButton small aria-label={`Delete ${event.name}`} disabled={action.isBusy} question={`Delete ${event.name}? Guests will lose their place at it.`}
                  onConfirm={() => void action.run(() => service.delete(event.id), "Event deleted.")}>Delete</ConfirmButton>
              </div>
            </li>
          ))}</ul>
        )}
      </Panel>
    </>
  );
}

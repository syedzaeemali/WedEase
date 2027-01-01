"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { CheckField, SelectField, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { confirmedGuests, guestStatuses, mealPreferences, mealTotals, type Attendance, type Guest, type GuestStatus, type MealPreference } from "@/domain/wedding";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useCouple } from "../couple-context";

const blank = { name: "", status: "Pending" as GuestStatus, attendance: [] as Attendance[] };

export function GuestManager() {
  const { services, wedding } = useCouple();
  const load = useCallback(async () => {
    const [guests, events] = await Promise.all([services.guests.list(wedding.id), services.events.list(wedding.id)]);
    return { guests, events };
  }, [services, wedding.id]);
  const state = useLiveData(load);
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const reset = () => { setEditingId(null); setValues(blank); };
  const edit = (guest: Guest) => { setEditingId(guest.id); setValues({ name: guest.name, status: guest.status, attendance: guest.attendance }); };
  const change = (eventId: string, changes: Partial<Attendance>) => set("attendance")(values.attendance.map((item) => item.eventId === eventId ? { ...item, ...changes } : item));
  const submit = onSubmit(async () => {
    if (await action.run(() => services.guests.save(wedding.id, values, editingId ?? undefined), editingId ? "Guest updated." : "Guest added.")) reset();
  });

  return (
    <Loaded state={state}>{({ guests, events }) => (
      <>
        <Messages error={action.error} notice={action.notice} />
        <Panel title={editingId ? `Edit ${values.name}` : "Add a guest"}>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Guest name" required maxLength={120} value={values.name} onChange={set("name")} />
              <SelectField label="RSVP" value={values.status} onChange={(status) => set("status")(status as GuestStatus)} options={guestStatuses} />
            </div>
            <fieldset className="space-y-3">
              <legend className="mb-2 text-sm font-medium">Invited to</legend>
              {events.length === 0 && <EmptyState>Add an event first.</EmptyState>}
              {events.map((event) => {
                const attending = values.attendance.find((item) => item.eventId === event.id);
                return (
                  <div key={event.id} className="grid items-end gap-3 rounded-xl border border-line p-3 sm:grid-cols-3">
                    <CheckField label={event.name} checked={Boolean(attending)} onChange={(checked) => set("attendance")(checked
                      ? [...values.attendance, { eventId: event.id, meal: "standard", tableNumber: null }] : values.attendance.filter((item) => item.eventId !== event.id))} />
                    {attending && <>
                      <SelectField label="Meal" value={attending.meal} onChange={(meal) => change(event.id, { meal: meal as MealPreference })} options={mealPreferences} />
                      <TextField label="Table (optional)" type="number" min={1} max={event.tableCount} value={attending.tableNumber === null ? "" : String(attending.tableNumber)} onChange={(table) => change(event.id, { tableNumber: table ? Number(table) : null })} />
                    </>}
                  </div>
                );
              })}
            </fieldset>
            <div className="flex gap-3"><Button type="submit" disabled={action.isBusy}>{editingId ? "Save guest" : "Add guest"}</Button>{editingId && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}</div>
          </form>
        </Panel>
        <Panel title="Seats and meals">
          <p className="mb-4 text-sm text-gray-600">Meals count confirmed guests only. A catering request that follows the guest list uses these numbers.</p>
          <ul className="grid gap-3 md:grid-cols-2">{events.map((event) => {
            const meals = mealTotals(guests, event.id);
            return <li key={event.id} className="rounded-xl bg-surface p-4 text-sm"><b>{event.name}</b><p>{confirmedGuests(guests, event.id)} confirmed of {event.guestCapacity} places</p><p className="text-xs text-gray-600">{mealPreferences.map((meal) => `${meal} ${meals[meal]}`).join(" · ")}</p></li>;
          })}</ul>
        </Panel>
        <Panel title={`Guests (${guests.length})`}>
          <TextField label="Search guests" type="search" value={query} onChange={setQuery} />
          <ul className="mt-4 divide-y divide-line">
            {guests.filter((guest) => guest.name.toLowerCase().includes(query.trim().toLowerCase())).map((guest) => (
              <li key={guest.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0"><b>{guest.name}</b><p className="text-xs text-gray-600">{guest.attendance.map((item) => `${events.find((event) => event.id === item.eventId)?.name}: ${item.meal}${item.tableNumber ? `, table ${item.tableNumber}` : ""}`).join(" · ") || "No event"}</p></div>
                <div className="flex items-center gap-2">
                  <Badge tone={guest.status === "Confirmed" ? "good" : guest.status === "Declined" ? "bad" : "warning"}>{guest.status}</Badge>
                  <Button small variant="secondary" aria-label={`Edit ${guest.name}`} onClick={() => edit(guest)}>Edit</Button>
                  <ConfirmButton small aria-label={`Delete ${guest.name}`} question={`Delete ${guest.name}?`} onConfirm={() => void action.run(() => services.guests.delete(guest.id), "Guest deleted.").then((done) => { if (done && editingId === guest.id) reset(); })}>Delete</ConfirmButton>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </>
    )}</Loaded>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import {
  getCateringQuantities,
  type Guest,
  type GuestInput,
  type GuestStatus,
  type MealPreference,
  type WeddingEvent,
} from "../model";

const mealLabels: Record<MealPreference, string> = {
  standard: "Standard",
  vegetarian: "Vegetarian",
  vegan: "Vegan",
  halal: "Halal",
};
const blankGuest: GuestInput = {
  name: "", status: "Pending", eventIds: [], tableAssignments: [], mealPreferences: [],
};

type GuestManagerProps = {
  guests: Guest[];
  events: WeddingEvent[];
  onSave: (guest: GuestInput, guestId?: string) => Promise<boolean>;
  onDelete: (guestId: string) => Promise<boolean>;
};

export function GuestManager({ guests, events, onSave, onDelete }: GuestManagerProps) {
  const [draft, setDraft] = useState<GuestInput>(blankGuest);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function edit(guest: Guest) {
    setEditingId(guest.id);
    setDraft({
      name: guest.name,
      status: guest.status,
      eventIds: [...guest.eventIds],
      tableAssignments: guest.tableAssignments.map((item) => ({ ...item })),
      mealPreferences: guest.mealPreferences.map((item) => ({ ...item })),
    });
  }

  function reset() {
    setEditingId(null);
    setDraft(blankGuest);
  }

  function setEventAttendance(eventId: string, attending: boolean) {
    setDraft((current) => ({
      ...current,
      eventIds: attending
        ? [...new Set([...current.eventIds, eventId])]
        : current.eventIds.filter((id) => id !== eventId),
      tableAssignments: attending
        ? current.tableAssignments
        : current.tableAssignments.filter((item) => item.eventId !== eventId),
      mealPreferences: attending
        ? current.mealPreferences.some((item) => item.eventId === eventId)
          ? current.mealPreferences
          : [...current.mealPreferences, { eventId, preference: "standard" }]
        : current.mealPreferences.filter((item) => item.eventId !== eventId),
    }));
  }

  function setMealPreference(eventId: string, preference: MealPreference) {
    setDraft((current) => ({
      ...current,
      mealPreferences: [
        ...current.mealPreferences.filter((item) => item.eventId !== eventId),
        { eventId, preference },
      ],
    }));
  }

  function setTable(eventId: string, rawValue: string) {
    setDraft((current) => ({
      ...current,
      tableAssignments: [
        ...current.tableAssignments.filter((item) => item.eventId !== eventId),
        ...(rawValue === "" ? [] : [{ eventId, tableNumber: Number(rawValue) }]),
      ],
    }));
  }

  async function remove(guestId: string) {
    const deleted = await onDelete(guestId);
    if (deleted && editingId === guestId) reset();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const saved = await onSave(draft, editingId ?? undefined);
    if (saved) reset();
    setSaving(false);
  }

  return (
    <section className="rounded-2xl border border-[#E9DDEF] bg-white p-6 shadow-sm">
      <h3 className="text-xl font-bold text-[#51265F]">Guests, seating & catering</h3>
      <p className="mt-2 text-sm text-gray-500">Each guest can have a different meal and table for every event they attend.</p>
      <form onSubmit={submit} className="mt-5 grid gap-4 rounded-xl bg-[#FAF7FC] p-4 lg:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Guest name
          <input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">RSVP status
          <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value as GuestStatus })} className="rounded-lg border bg-white p-2.5">
            <option value="Pending">Pending</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Declined">Declined</option>
          </select>
        </label>
        <fieldset className="grid gap-2 text-sm lg:row-span-2">
          <legend className="font-medium">Events this guest will attend</legend>
          {events.length === 0 && <p className="text-gray-500">Create an event before assigning guests.</p>}
          {events.map((event) => (
            <label key={event.id} className="flex items-center gap-2 rounded-lg border bg-white p-2.5">
              <input type="checkbox" checked={draft.eventIds.includes(event.id)} onChange={(change) => setEventAttendance(event.id, change.target.checked)} />
              <span>{event.name} <span className="text-gray-500">· capacity {event.guestCapacity}</span></span>
            </label>
          ))}
        </fieldset>
        <fieldset className="grid gap-2 text-sm">
          <legend className="font-medium">Meal and table by selected event</legend>
          {events.filter((event) => draft.eventIds.includes(event.id)).map((event) => {
            const meal = draft.mealPreferences.find((item) => item.eventId === event.id)?.preference ?? "standard";
            const assignment = draft.tableAssignments.find((item) => item.eventId === event.id);
            return (
              <div key={event.id} className="grid gap-2 rounded-lg border bg-white p-3 sm:grid-cols-2">
                <p className="font-semibold sm:col-span-2">{event.name} · {event.seatsPerTable} seats per table</p>
                <label className="grid gap-1">Meal preference
                  <select value={meal} onChange={(change) => setMealPreference(event.id, change.target.value as MealPreference)} className="rounded-md border p-2">
                    {Object.entries(mealLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="grid gap-1">Table number (optional)
                  <input type="number" min={1} max={event.tableCount} value={assignment?.tableNumber ?? ""} onChange={(change) => setTable(event.id, change.target.value)} placeholder={`1–${event.tableCount}`} className="rounded-md border p-2" />
                </label>
              </div>
            );
          })}
          {draft.eventIds.length === 0 && <p className="text-gray-500">Select at least one event to choose a meal or table.</p>}
        </fieldset>
        <div className="flex flex-wrap gap-2 lg:col-span-2">
          <button disabled={saving} className="rounded-xl bg-[#51265F] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {saving ? "Saving…" : editingId ? "Save guest" : "Add guest"}
          </button>
          {editingId && <button type="button" onClick={reset} className="rounded-xl border px-5 py-3">Cancel edit</button>}
        </div>
      </form>

      <div className="mt-6 space-y-3">
        {guests.map((guest) => (
          <article key={guest.id} className="rounded-xl border border-[#EEE4F3] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="font-bold text-[#51265F]">{guest.name}</h4>
                <p className="mt-1 text-sm text-gray-600">{guest.status}</p>
                <ul className="mt-2 space-y-1 text-xs text-gray-500">
                  {guest.eventIds.length === 0 && <li>No event assigned</li>}
                  {guest.eventIds.map((eventId) => {
                    const event = events.find((item) => item.id === eventId);
                    const meal = guest.mealPreferences.find((item) => item.eventId === eventId)?.preference;
                    const table = guest.tableAssignments.find((item) => item.eventId === eventId)?.tableNumber;
                    return <li key={eventId}>{event?.name ?? "Removed event"}: {meal ? mealLabels[meal] : "Meal not set"}{table ? ` · table ${table}` : ""}</li>;
                  })}
                </ul>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => edit(guest)} className="rounded-lg border px-3 py-2 text-sm">Edit</button>
                <button type="button" onClick={() => void remove(guest.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700">Delete</button>
              </div>
            </div>
          </article>
        ))}
        {guests.length === 0 && <p className="text-sm text-gray-500">No guests yet. Add the first guest above.</p>}
      </div>

      <div className="mt-6 rounded-xl bg-[#F5EFF8] p-4">
        <h4 className="font-semibold text-[#51265F]">Confirmed catering quantities</h4>
        <p className="mt-1 text-xs text-gray-600">Counts include confirmed guests assigned to each event.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {events.map((event) => {
            const quantities = getCateringQuantities(guests, event.id);
            return (
              <div key={event.id} className="rounded-lg bg-white p-3 text-sm">
                <p className="font-semibold">{event.name}</p>
                <p className="mt-1 text-xs text-gray-600">
                  {Object.entries(quantities).map(([meal, count]) => `${mealLabels[meal as MealPreference]} ${count}`).join(" · ")}
                </p>
              </div>
            );
          })}
          {events.length === 0 && <p className="text-xs text-gray-500">Add an event to calculate catering quantities.</p>}
        </div>
      </div>
    </section>
  );
}
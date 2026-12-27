"use client";

import { useState, type FormEvent } from "react";
import type { WeddingEvent, WeddingEventInput } from "../model";

type EventDraft = Omit<WeddingEventInput, "color">;
const blankEvent: EventDraft = {
  name: "", date: "", venue: "", city: "", guestCapacity: 100,
  tableCount: 10, seatsPerTable: 10, budget: 0,
};

type EventManagerProps = {
  events: WeddingEvent[];
  onSave: (event: WeddingEventInput, eventId?: string) => Promise<boolean>;
  onDelete: (eventId: string) => Promise<boolean>;
};

export function EventManager({ events, onSave, onDelete }: EventManagerProps) {
  const [draft, setDraft] = useState<EventDraft>(blankEvent);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function edit(event: WeddingEvent) {
    setEditingId(event.id);
    setDraft({
      name: event.name, date: event.date, venue: event.venue, city: event.city,
      guestCapacity: event.guestCapacity, tableCount: event.tableCount,
      seatsPerTable: event.seatsPerTable, budget: event.budget,
    });
  }

  function reset() {
    setEditingId(null);
    setDraft(blankEvent);
  }

  async function remove(eventId: string) {
    const deleted = await onDelete(eventId);
    if (deleted && editingId === eventId) reset();
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    setSaving(true);
    const saved = await onSave({ ...draft, color: "#8951A3" }, editingId ?? undefined);
    if (saved) reset();
    setSaving(false);
  }

  return (
    <section className="rounded-2xl border border-[#E9DDEF] bg-white p-6 shadow-sm">
      <h3 className="text-xl font-bold text-[#51265F]">Wedding events</h3>
      <p className="mt-2 text-sm text-gray-500">Each event has its own date, venue, guest limit and table plan.</p>
      <form onSubmit={submit} className="mt-5 grid gap-4 rounded-xl bg-[#FAF7FC] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="grid gap-1 text-sm font-medium">Event name
          <input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Date
          <input required type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Venue
          <input required value={draft.venue} onChange={(event) => setDraft({ ...draft, venue: event.target.value })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">City
          <input required value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Guest capacity
          <input required min={1} type="number" value={draft.guestCapacity} onChange={(event) => setDraft({ ...draft, guestCapacity: Number(event.target.value) })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Tables
          <input required min={1} type="number" value={draft.tableCount} onChange={(event) => setDraft({ ...draft, tableCount: Number(event.target.value) })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Seats per table
          <input required min={1} type="number" value={draft.seatsPerTable} onChange={(event) => setDraft({ ...draft, seatsPerTable: Number(event.target.value) })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Event budget (Rs.)
          <input required min={0} type="number" value={draft.budget} onChange={(event) => setDraft({ ...draft, budget: Number(event.target.value) })} className="rounded-lg border bg-white p-2.5" />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button disabled={saving} className="rounded-xl bg-[#51265F] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {saving ? "Saving…" : editingId ? "Save event" : "Add event"}
          </button>
          {editingId && <button type="button" onClick={reset} className="rounded-xl border px-5 py-3">Cancel edit</button>}
        </div>
      </form>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {events.map((event) => (
          <article key={event.id} className="rounded-xl border border-[#EEE4F3] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="font-bold text-[#51265F]">{event.name}</h4>
                <p className="mt-1 text-sm text-gray-600">{event.date} · {event.venue}, {event.city}</p>
                <p className="mt-2 text-xs text-gray-500">Capacity {event.guestCapacity} · {event.tableCount} tables × {event.seatsPerTable} seats</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => edit(event)} className="rounded-lg border px-3 py-2 text-sm">Edit</button>
                <button type="button" onClick={() => void remove(event.id)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700">Delete</button>
              </div>
            </div>
          </article>
        ))}
        {events.length === 0 && <p className="text-sm text-gray-500">No events yet. Add the first event above.</p>}
      </div>
    </section>
  );
}
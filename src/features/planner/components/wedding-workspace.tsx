"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextArea } from "@/components/ui/form";
import { MetricCard, Panel } from "@/components/ui/panel";
import { mealPreferences } from "@/domain/wedding";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { WeddingOverview } from "@/services/planner/planner-service";
import { BookingStatusBadge } from "../../booking/components/status-badge";
import { EventManager } from "../../wedding/components/event-manager";
import { assigneeOptions, TaskManager } from "../../wedding/components/task-manager";
import { usePlanner } from "../planner-context";

const tabs = ["Overview", "Events", "Tasks", "Find vendors", "Notes"] as const;

export function WeddingWorkspace({ weddingId }: { weddingId: string }) {
  const services = usePlanner();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview");
  const load = useCallback(() => services.planner.getOverview(weddingId), [services, weddingId]);
  const state = useLiveData(load);
  return (
    <>
      <Link href="/planner" className="text-sm font-bold text-brand-accent">← All weddings</Link>
      <Loaded state={state}>{(overview) => (
        <>
          <h2 className="font-serif text-3xl font-bold text-brand">{overview.wedding.coupleNames}</h2>
          <div role="group" aria-label="Sections" className="flex flex-wrap gap-2">{tabs.map((name) => <Button key={name} small variant={tab === name ? "primary" : "secondary"} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</Button>)}</div>
          {tab === "Overview" && <Overview overview={overview} />}
          {tab === "Events" && <EventManager weddingId={weddingId} events={overview.events} service={services.events} />}
          {tab === "Tasks" && <TaskManager weddingId={weddingId} events={overview.events} service={services.tasks} assignees={assigneeOptions(true, overview.bookings)} />}
          {tab === "Find vendors" && <Suggestions overview={overview} />}
          {tab === "Notes" && <Notes overview={overview} />}
        </>
      )}</Loaded>
    </>
  );
}

function Overview({ overview: { wedding, budget, guests, events, bookings } }: { overview: WeddingOverview }) {
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3">
        <MetricCard label="Guests confirmed" value={`${guests.confirmed} of ${guests.total}`} icon="♧" tone="#E5F0E5" />
        <MetricCard label="Budget" value={formatMoney(budget.total)} icon="◉" tone="#FFF0DF" />
        <MetricCard label={budget.remaining < 0 ? "Over budget" : "Budget left"} value={formatMoney(Math.abs(budget.remaining))} icon="▤" tone={budget.remaining < 0 ? "#FBE6ED" : "#F1E5F8"} />
      </section>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="What the couple wants"><p className="whitespace-pre-wrap text-sm">{wedding.requirements || "Nothing written yet."}</p><p className="mt-3 text-sm text-gray-600">{wedding.date || "No date yet"} · {wedding.venue} {wedding.city}</p></Panel>
        <Panel title="Bookings">{bookings.length === 0 ? <EmptyState>No bookings yet.</EmptyState> : <ul className="space-y-3">{bookings.map((booking) => <li key={booking.id} className="flex items-center justify-between gap-3 text-sm"><span><b>{booking.vendorName}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span><BookingStatusBadge status={booking.status} /></li>)}</ul>}</Panel>
        <Panel title="Guests and meals by event"><ul className="space-y-3">{events.map((event) => <li key={event.id} className="text-sm"><b>{event.name}</b>: {event.confirmedGuests} of {event.guestCapacity}<span className="block text-xs text-gray-600">{mealPreferences.map((meal) => `${meal} ${event.meals[meal]}`).join(" · ")}</span></li>)}</ul></Panel>
        <Panel title="Budget by category"><ul className="space-y-2">{budget.lines.map((line) => <li key={line.category} className="flex justify-between gap-3 text-sm"><span>{line.category}</span><span className={line.remaining < 0 ? "font-semibold text-rose-700" : ""}>{line.remaining < 0 ? `${formatMoney(-line.remaining)} over` : `${formatMoney(line.remaining)} left`}</span></li>)}</ul></Panel>
      </div>
    </>
  );
}

function Suggestions({ overview: { events, budget } }: { overview: WeddingOverview }) {
  const { planner } = usePlanner();
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [category, setCategory] = useState(budget.lines[0]?.category ?? "");
  const load = useCallback(async () => eventId && category ? planner.suggestVendors(eventId, category) : null, [planner, eventId, category]);
  const { data, error } = useLiveData(load);
  if (events.length === 0) return <EmptyState>Add an event first. Suggestions depend on its date.</EmptyState>;
  return (
    <Panel title="Vendors who fit">
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <SelectField label="Event" value={eventId} onChange={setEventId} options={events.map((event) => ({ value: event.id, label: `${event.name}, ${event.date}` }))} />
        <SelectField label="Category" value={category} onChange={setCategory} options={budget.lines.map((line) => line.category)} />
      </div>
      <Messages error={error} />
      {data && <>
        <p className="mb-3 text-sm">{data.budgetLeft === null ? "No budget is set for this category, so price is not limited." : `Budget left: ${formatMoney(data.budgetLeft)}.`} Only vendors who are free that day are shown.</p>
        {data.vendors.length === 0 ? <EmptyState>No free vendor fits this budget.</EmptyState> : <ul className="divide-y divide-line">{data.vendors.map((item) => <li key={item.vendor.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span><b>{item.vendor.businessName}</b><span className="block text-xs text-gray-600">{item.vendor.city} · {item.serviceNames.join(", ")} · {item.rating ? `★ ${item.rating}` : "no reviews"}</span></span><span className="flex items-center gap-3">{formatMoney(item.estimatedPrice)}<Badge tone="good">Free</Badge></span></li>)}</ul>}
        <p className="mt-4 text-xs text-gray-600">Share a suggestion in Notes. The couple sends the request themselves.</p>
      </>}
    </Panel>
  );
}

function Notes({ overview: { wedding, notes } }: { overview: WeddingOverview }) {
  const { planner } = usePlanner();
  const action = useAction();
  const [text, setText] = useState("");
  return (
    <Panel title="Notes">
      <form className="mb-5 space-y-3" onSubmit={(event) => { event.preventDefault(); void action.run(() => planner.postNote(wedding.id, text), "Note posted.").then((done) => { if (done) setText(""); }); }}>
        <Messages error={action.error} notice={action.notice} />
        <TextArea label="New note" hint="The couple and every vendor with an open booking can read it." required maxLength={600} value={text} onChange={setText} />
        <Button type="submit" disabled={action.isBusy}>Post note</Button>
      </form>
      {notes.length === 0 ? <EmptyState>No notes yet.</EmptyState> : <ul className="space-y-3">{notes.map((note) => <li key={note.id} className="rounded-xl bg-surface p-4 text-sm"><p>{note.text}</p><p className="mt-1 text-xs text-gray-600">{note.authorName} · {formatTime(note.createdAt)}</p></li>)}</ul>}
    </Panel>
  );
}

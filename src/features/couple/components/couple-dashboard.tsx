"use client";

import Link from "next/link";
import { useCallback } from "react";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, Loaded, Messages, Progress } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { daysBetween, describeDueDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { BookingStatusBadge } from "../../booking/components/status-badge";
import { useCouple } from "../couple-context";

const linkClass = "mt-5 inline-block text-sm font-bold text-brand-accent";

export function CoupleDashboard() {
  const { services, wedding } = useCouple();
  const today = useToday();
  const load = useCallback(async () => {
    const [events, guests, tasks, budget, bookings] = await Promise.all([
      services.events.list(wedding.id), services.guests.list(wedding.id), services.tasks.list(wedding.id), services.budget.get(wedding.id), services.bookings.list(),
    ]);
    return { events, guests, tasks, budget: budget.summary, bookings };
  }, [services, wedding.id]);
  const state = useLiveData(load);

  return (
    <Loaded state={state}>{({ events, guests, tasks, budget, bookings }) => {
      const done = tasks.filter((task) => task.status === "Done").length;
      const overLines = budget.lines.filter((line) => line.remaining < 0 && line.budget > 0);
      const due = bookings.flatMap((file) => file.instalments.filter((item) => item.status === "scheduled" || item.status === "overdue").map((item) => ({ ...item, vendorName: file.booking.vendorName })))
        .sort((left, right) => left.dueDate.localeCompare(right.dueDate));
      const days = wedding.date ? daysBetween(today, wedding.date) : null;
      const count = (status: string) => guests.filter((guest) => guest.status === status).length;
      return (
        <>
          <section className="rounded-3xl border border-[#E5D4EE] bg-gradient-to-r from-[#EAD8F5] via-[#F4E8FA] to-[#FCEEF5] p-7 md:p-9">
            <h2 className="font-serif text-3xl font-bold text-brand md:text-4xl">{wedding.weddingName || "Let’s plan your wedding"}</h2>
            <p className="mt-3 max-w-xl text-[#65566C]">{wedding.date ? `${wedding.coupleNames} · ${wedding.date} · ${wedding.venue}, ${wedding.city}` : "Start by adding your wedding date and location."}</p>
            {days !== null && days >= 0 && <p className="mt-2 font-bold text-brand">{days === 0 ? "Today is the day!" : `${days} days to go`}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/couple/vendors" className={buttonClass()}>Find vendors</Link>
              <Link href="/couple/details" className={buttonClass("secondary")}>{wedding.date ? "Edit wedding details" : "Add wedding details"}</Link>
            </div>
          </section>
          {wedding.requestedPlannerId && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">A planner asked to plan your wedding. <Link href="/couple/details" className="font-bold text-brand-accent">Answer the request</Link></p>}
          {overLines.length > 0 && <Messages error={`Over budget: ${overLines.map((line) => `${line.category} by ${formatMoney(-line.remaining)}`).join(", ")}.`} />}
          <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Guests confirmed" value={`${count("Confirmed")} of ${guests.length}`} icon="♧" tone="#E5F0E5" />
            <MetricCard label="Events" value={events.length} icon="▦" tone="#F1E5F8" />
            <MetricCard label="Budget left" value={formatMoney(budget.remaining)} icon="◉" tone="#FFF0DF" />
            <MetricCard label="Tasks done" value={`${done} of ${tasks.length}`} icon="☑" tone="#FBE6ED" />
          </section>
          <section className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
            <Panel title="Next tasks">
              <Progress label="Tasks done" percent={tasks.length ? (done / tasks.length) * 100 : 0} />
              <ul className="mt-4 space-y-3 text-sm">{tasks.filter((task) => task.status !== "Done").slice(0, 4).map((task) => (
                <li key={task.id}><b>{task.title}</b><span className="block text-xs text-gray-600">{task.deadline ? describeDueDate(task.deadline, today) : "No deadline"}{task.shownStatus === "Blocked" && " · waiting for another task"}</span></li>
              ))}</ul>
              <Link href="/couple/tasks" className={linkClass}>All tasks →</Link>
            </Panel>
            <Panel title="Next payments">
              {due.length === 0 ? <EmptyState>Nothing to pay right now.</EmptyState> : <ul className="space-y-3 text-sm">{due.slice(0, 4).map((item) => (
                <li key={item.id} className="flex justify-between gap-3"><span><b>{item.vendorName}</b><span className={`block text-xs ${item.status === "overdue" ? "font-semibold text-rose-700" : "text-gray-600"}`}>{item.label} · {describeDueDate(item.dueDate, today)}</span></span><span>{formatMoney(item.amount)}</span></li>
              ))}</ul>}
              <Link href="/couple/bookings" className={linkClass}>Pay or review bookings →</Link>
            </Panel>
            <Panel title="Budget">
              <p className="mb-3 text-sm">{formatMoney(budget.spent)} of {formatMoney(budget.total)}</p>
              <Progress label="Budget used" percent={budget.total ? (budget.spent / budget.total) * 100 : 0} />
              <Link href="/couple/budget" className={linkClass}>Manage budget →</Link>
            </Panel>
            <Panel title="Events">
              {events.length === 0 ? <EmptyState>Add an event to begin.</EmptyState> : <ul className="space-y-3 text-sm">{events.slice(0, 5).map((event) => <li key={event.id} className="flex justify-between gap-3"><b>{event.name}</b><span className="text-gray-600">{event.date}</span></li>)}</ul>}
              <Link href="/couple/events" className={linkClass}>Manage events →</Link>
            </Panel>
            <Panel title="Vendor bookings">
              {bookings.length === 0 ? <EmptyState>No bookings yet.</EmptyState> : <ul className="space-y-3 text-sm">{bookings.slice(0, 4).map(({ booking }) => <li key={booking.id} className="flex items-center justify-between gap-3"><span><b>{booking.vendorName}</b><span className="block text-xs text-gray-600">{booking.eventDate}</span></span><BookingStatusBadge status={booking.status} /></li>)}</ul>}
              <Link href="/couple/bookings" className={linkClass}>My bookings →</Link>
            </Panel>
            <Panel title="RSVP">
              <p className="text-sm">{count("Confirmed")} confirmed · {count("Pending")} pending · {count("Declined")} declined</p>
              <Link href="/couple/guests" className={linkClass}>Manage guests →</Link>
            </Panel>
          </section>
        </>
      );
    }}</Loaded>
  );
}

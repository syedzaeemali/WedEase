"use client";

import Link from "next/link";
import { useCallback } from "react";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, Messages } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import { BookingStatusBadge } from "../../booking/components/booking-explorer";
import { useWorkspace } from "../couple-workspace-context";
import { formatMoney, getTaskStatus } from "../model";
import { useCoupleMarketplace } from "../use-couple-marketplace";

const sources = [repositories.bookings];
const linkClass = "mt-5 inline-block text-sm font-bold text-brand-accent";

export function CoupleDashboard() {
  const { workspace, completed, progress, spent, confirmed, pending, budgetUsage, remainingBudget, error, isBusy, transitionTask } = useWorkspace();
  const { bookings: bookingService } = useCoupleMarketplace();
  const loadBookings = useCallback(() => bookingService.list(), [bookingService]);
  const { data: bookings, error: bookingError } = useLiveData(loadBookings, sources);
  const { profile } = workspace;

  return (
    <>
      <Messages error={error ?? bookingError} />
      <section className="rounded-3xl border border-[#E5D4EE] bg-gradient-to-r from-[#EAD8F5] via-[#F4E8FA] to-[#FCEEF5] p-7 md:p-9">
        <p className="text-sm font-bold tracking-widest text-[#74408c]">WELCOME TO WEDEASE</p>
        <h2 className="mt-3 font-serif text-3xl font-bold text-brand md:text-4xl">{profile.weddingName || "Let’s plan your wedding"}</h2>
        <p className="mt-3 max-w-xl text-[#65566C]">
          {profile.date ? `${profile.coupleNames} · ${profile.date} · ${profile.venue}, ${profile.city}` : "Start by adding your wedding date and location."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/couple/vendors" className={buttonClass()}>Find Vendors</Link>
          <Link href="/couple/details" className={buttonClass("secondary")}>{profile.date ? "Edit Wedding Details" : "Add Wedding Details"}</Link>
        </div>
      </section>

      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Guests" value={workspace.guests.length} icon="♧" tone="#E5F0E5" />
        <MetricCard label="Total Events" value={workspace.events.length} icon="▦" tone="#F1E5F8" />
        <MetricCard label="Total Budget" value={formatMoney(workspace.budget)} icon="◉" tone="#FFF0DF" />
        <MetricCard label="Tasks Completed" value={`${completed}/${workspace.tasks.length}`} icon="☑" tone="#FBE6ED" />
      </section>

      {remainingBudget < 0 && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">Wedding expenses are {formatMoney(Math.abs(remainingBudget))} over the total budget.</p>}

      <section className="grid gap-5 lg:grid-cols-3">
        <Panel title="Planning Progress">
          {workspace.tasks.length === 0 ? <EmptyState>No tasks yet. Add your first task to track progress.</EmptyState> : (
            <>
              <div className="flex justify-between text-sm"><span>Completed tasks</span><b>{progress}%</b></div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
                <div style={{ width: `${progress}%` }} className="h-full rounded-full bg-gradient-to-r from-[#8951A3] to-[#C18BDA]" />
              </div>
              <div className="mt-5 space-y-3">
                {workspace.tasks.slice(0, 5).map((task) => (
                  <label key={task.id} className="flex items-center gap-3 text-sm">
                    <input type="checkbox" checked={task.done} disabled={isBusy || getTaskStatus(task, workspace.tasks) === "Blocked"} onChange={() => void transitionTask(task.id, task.done ? "reopen" : "complete")} className="h-4 w-4 accent-brand-accent disabled:opacity-40" />
                    <span className={task.done ? "text-gray-500 line-through" : ""}>{task.title}</span>
                  </label>
                ))}
              </div>
            </>
          )}
          <Link href="/couple/tasks" className={linkClass}>View all tasks →</Link>
        </Panel>
        <Panel title="Upcoming Events">
          {workspace.events.length === 0 ? <EmptyState>Add an event to begin your timeline.</EmptyState> : (
            <div className="space-y-4">
              {workspace.events.slice(0, 5).map((event) => (
                <div key={event.id} className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 text-sm">
                  <span><span aria-hidden="true" style={{ color: event.color }}>● </span><b>{event.name}</b><span className="block text-xs text-gray-600">{event.venue}, {event.city}</span></span>
                  <span className="shrink-0 text-xs text-gray-600">{event.date}</span>
                </div>
              ))}
            </div>
          )}
          <Link href="/couple/events" className={linkClass}>Manage events →</Link>
        </Panel>
        <Panel title="Budget Overview">
          <p className="text-xl font-bold">{formatMoney(spent)}</p>
          <p className="mt-1 text-xs text-gray-600">Recorded expenses of {formatMoney(workspace.budget)}</p>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
            <div style={{ width: `${Math.min(budgetUsage, 100)}%` }} className="h-full rounded-full bg-[#9856B8]" />
          </div>
          <p className="mt-2 text-right text-sm font-bold text-brand-accent">{budgetUsage}% used</p>
          <Link href="/couple/budget" className={linkClass}>Manage budget →</Link>
        </Panel>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <Panel title="Vendor Bookings">
          {!bookings || bookings.length === 0 ? <EmptyState>No booking requests yet. Browse vendors to send your first one.</EmptyState> : (
            <ul className="space-y-3">
              {bookings.slice(0, 3).map((booking) => (
                <li key={booking.id} className="flex items-center justify-between gap-3 text-sm">
                  <span><b>{booking.vendorName}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span>
                  <BookingStatusBadge status={booking.status} />
                </li>
              ))}
            </ul>
          )}
          <Link href="/couple/bookings" className={linkClass}>View my bookings →</Link>
        </Panel>
        <Panel title="Guest RSVP Summary">
          <p className="text-sm">{confirmed} confirmed · {pending} pending · {workspace.guests.length} total</p>
          <Link href="/couple/guests" className={linkClass}>Manage guests →</Link>
        </Panel>
      </section>
    </>
  );
}

"use client";

import Link from "next/link";
import { useCallback } from "react";
import { EmptyState, Loaded } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import { BookingStatusBadge } from "../../booking/components/status-badge";
import { useVendor } from "../vendor-context";

const linkClass = "mt-5 inline-block text-sm font-bold text-brand-accent";

export function VendorDashboard() {
  const services = useVendor();
  const today = useToday();
  const load = useCallback(async () => {
    const [profile, files, earnings, tasks] = await Promise.all([services.profile.getProfile(), services.bookings.list(), services.bookings.getEarnings(), services.tasks.listForVendor()]);
    return { profile, files, earnings, tasks };
  }, [services]);
  const state = useLiveData(load);
  return (
    <Loaded state={state}>{({ profile, files, earnings, tasks }) => {
      const waiting = files.filter((file) => file.booking.status === "requested" || file.booking.status === "deposit paid");
      const upcoming = files.filter((file) => ["accepted", "deposit paid", "confirmed"].includes(file.booking.status) && file.booking.eventDate >= today).sort((left, right) => left.booking.eventDate.localeCompare(right.booking.eventDate));
      const late = files.flatMap((file) => file.instalments.filter((item) => item.status === "overdue").map((item) => ({ ...item, coupleName: file.booking.coupleName })));
      const list = (rows: typeof files, empty: string) => rows.length === 0 ? <EmptyState>{empty}</EmptyState> : (
        <ul className="space-y-3 text-sm">{rows.slice(0, 5).map(({ booking }) => <li key={booking.id} className="flex items-center justify-between gap-3"><span><b>{booking.coupleName}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span><BookingStatusBadge status={booking.status} /></li>)}</ul>
      );
      return (
        <>
          <p className="text-gray-600">{profile.businessName} · {profile.category} · {profile.city}</p>
          <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Waiting for you" value={waiting.length} icon="▤" tone="#FFF0DF" />
            <MetricCard label="Upcoming bookings" value={upcoming.length} icon="▦" tone="#F1E5F8" />
            <MetricCard label="Received" value={formatMoney(earnings.received)} icon="◉" tone="#E5F0E5" />
            <MetricCard label="Still to come" value={formatMoney(earnings.expected)} icon="☑" tone="#FBE6ED" />
          </section>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Panel title="Waiting for you">{list(waiting, "Nothing to answer.")}<Link href="/vendor/bookings" className={linkClass}>Open bookings →</Link></Panel>
            <Panel title="Upcoming">{list(upcoming, "No agreed bookings ahead.")}<Link href="/vendor/calendar" className={linkClass}>Open calendar →</Link></Panel>
            <Panel title="Late payments">{late.length === 0 ? <EmptyState>No payment is late.</EmptyState> : <ul className="space-y-3 text-sm">{late.map((item) => <li key={item.id} className="flex justify-between gap-3"><span><b>{item.coupleName}</b><span className="block text-xs text-rose-700">{item.label}, due {item.dueDate}</span></span>{formatMoney(item.amount)}</li>)}</ul>}</Panel>
            <Panel title="Your tasks">{tasks.filter((task) => task.status !== "Done").length === 0 ? <EmptyState>No open tasks.</EmptyState> : <ul className="space-y-3 text-sm">{tasks.filter((task) => task.status !== "Done").map((task) => <li key={task.id}><b>{task.title}</b><span className="block text-xs text-gray-600">{task.coupleNames}{task.deadline && ` · due ${task.deadline}`}</span></li>)}</ul>}<Link href="/vendor/tasks" className={linkClass}>Open tasks →</Link></Panel>
          </div>
        </>
      );
    }}</Loaded>
  );
}

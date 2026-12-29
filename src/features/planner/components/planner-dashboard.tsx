"use client";

import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { localToday } from "@/lib/dates";
import { usePlannerData } from "../use-planner-portal";
import { DueBadge, EventStatusBadge } from "./planner-badges";

export function PlannerDashboard() {
  const { data, error } = usePlannerData();
  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;

  const today = localToday();
  const upcoming = data.events.filter((event) => event.date >= today && event.status !== "cancelled" && event.status !== "completed");
  const openTasks = data.tasks.filter((task) => task.status !== "done");
  const overdue = openTasks.filter((task) => task.dueDate < today);

  return (
    <>
      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Assigned Clients" value={data.clients.length} icon="♡" tone="#F1E5F8" />
        <MetricCard label="Upcoming Events" value={upcoming.length} icon="▦" tone="#E5F0E5" />
        <MetricCard label="Open Tasks" value={openTasks.length} icon="☑" tone="#FFF0DF" />
        <MetricCard label="Overdue Tasks" value={overdue.length} icon="◷" tone="#FBE6ED" />
      </section>
      {data.clients.length === 0 && (
        <Panel title="Add your first client">
          <p className="mb-4 text-sm text-gray-600">Events and tasks belong to a client, so start by choosing a couple.</p>
          <Link href="/planner/clients" className={buttonClass()}>Add a client</Link>
        </Panel>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Upcoming events">
          {upcoming.length === 0 ? <EmptyState>No upcoming events.</EmptyState> : (
            <ul className="space-y-3">
              {upcoming.slice(0, 5).map((event) => (
                <li key={event.id} className="flex items-center justify-between gap-3 text-sm">
                  <span><b>{event.name}</b><span className="block text-xs text-gray-600">{data.clients.find((client) => client.id === event.clientId)?.name} · {event.date}</span></span>
                  <EventStatusBadge status={event.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Outstanding tasks">
          {openTasks.length === 0 ? <EmptyState>No open tasks.</EmptyState> : (
            <ul className="space-y-3">
              {openTasks.slice(0, 5).map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 text-sm">
                  <span><b>{task.title}</b><span className="block text-xs text-gray-600">{data.clients.find((client) => client.id === task.clientId)?.name}</span></span>
                  <DueBadge task={task} today={today} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

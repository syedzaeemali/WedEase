"use client";

import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/panel";
import { describeDueDate, localToday } from "@/lib/dates";
import { buildSchedule } from "../model";
import { usePlannerData } from "../use-planner-portal";

export function PlannerSchedule() {
  const { data, error } = usePlannerData();
  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  const today = localToday();
  const entries = buildSchedule(data.events, data.tasks);
  const days = [...new Set(entries.map((entry) => entry.date))];

  return (
    <Panel title="Timeline">
      <p className="mb-5 text-sm text-gray-600">Events that are not cancelled, and tasks that are not done, in date order.</p>
      {days.length === 0 ? <EmptyState>Nothing scheduled yet.</EmptyState> : (
        <ol className="space-y-5 border-l-2 border-line pl-5">
          {days.map((day) => (
            <li key={day}>
              <h3 className={`font-bold ${day < today ? "text-gray-600" : "text-brand"}`}>
                {new Date(`${day}T00:00:00`).toLocaleDateString("en-PK", { weekday: "short", day: "numeric", month: "long", year: "numeric" })}{day === today && " (today)"}
              </h3>
              <ul className="mt-2 space-y-2">
                {entries.filter((entry) => entry.date === day).map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-3 text-sm">
                    <span><b>{entry.title}</b><span className="block text-xs text-gray-600">{data.clients.find((client) => client.id === entry.clientId)?.name} · {entry.detail}</span></span>
                    <span className="flex flex-wrap justify-end gap-2">
                      {entry.kind === "Task" && day < today && <Badge tone="bad">{describeDueDate(day, today)}</Badge>}
                      <Badge tone={entry.kind === "Event" ? "good" : "warning"}>{entry.kind}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

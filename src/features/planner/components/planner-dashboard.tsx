"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/form";
import { MetricCard, Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import type { Clash } from "@/services/planner/planner-service";
import { EventStatusBadge } from "../../wedding/components/event-manager";
import { usePlanner } from "../planner-context";

function usePlannerData() {
  const { planner } = usePlanner();
  const load = useCallback(async () => {
    const [weddings, waiting, events, clashes] = await Promise.all([planner.listWeddings(), planner.listPendingRequests(), planner.listEvents(), planner.findClashes()]);
    return { weddings, waiting, events, clashes };
  }, [planner]);
  return useLiveData(load);
}

function ClashList({ clashes }: { clashes: Clash[] }) {
  if (clashes.length === 0) return <EmptyState>No clashes found.</EmptyState>;
  return <ul className="space-y-2">{clashes.map((clash) => <li key={clash.text} role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"><b>{clash.date}:</b> {clash.text}</li>)}</ul>;
}

export function PlannerDashboard() {
  const state = usePlannerData();
  const today = useToday();
  return (
    <Loaded state={state}>{({ weddings, waiting, events, clashes }) => {
      const upcoming = events.filter((event) => event.date >= today && event.status !== "cancelled");
      return (
        <>
          <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-3">
            <MetricCard label="Your weddings" value={weddings.length} icon="♡" tone="#F1E5F8" />
            <MetricCard label="Upcoming events" value={upcoming.length} icon="▦" tone="#FFF0DF" />
            <MetricCard label="Clashes" value={clashes.length} icon="⚠" tone={clashes.length ? "#FBE6ED" : "#E5F0E5"} />
          </section>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Your weddings">
              {weddings.length === 0 ? <EmptyState>No weddings yet. Ask a couple below.</EmptyState> : <ul className="space-y-3">{weddings.map((wedding) => (
                <li key={wedding.id} className="flex flex-wrap items-center justify-between gap-3 text-sm"><span><b>{wedding.coupleNames}</b><span className="block text-xs text-gray-600">{wedding.date || "No date yet"} {wedding.city}</span></span><Link href={`/planner/weddings/${wedding.id}`} aria-label={`Open ${wedding.coupleNames}`} className={buttonClass("secondary", true)}>Open</Link></li>
              ))}</ul>}
              <RequestForm />
              {waiting.length > 0 && <p className="mt-4 text-sm text-gray-600">Waiting for an answer: {waiting.join(", ")}</p>}
            </Panel>
            <Panel title="Next events">{upcoming.length === 0 ? <EmptyState>No events ahead.</EmptyState> : <ul className="space-y-3">{upcoming.slice(0, 6).map((event) => <li key={event.id} className="flex items-center justify-between gap-3 text-sm"><span><b>{event.name}</b> · {event.coupleNames}<span className="block text-xs text-gray-600">{event.date}, {event.startTime}</span></span><EventStatusBadge status={event.status} /></li>)}</ul>}</Panel>
          </div>
          <Panel title="Clashes"><ClashList clashes={clashes} /></Panel>
        </>
      );
    }}</Loaded>
  );
}

function RequestForm() {
  const { planner } = usePlanner();
  const action = useAction();
  const [email, setEmail] = useState("");
  return (
    <form className="mt-5 space-y-3 border-t border-line pt-4" onSubmit={(event) => { event.preventDefault(); void action.run(() => planner.requestWedding(email), "Request sent. You can open the wedding when the couple accepts.").then((sent) => { if (sent) setEmail(""); }); }}>
      <Messages error={action.error} notice={action.notice} />
      <TextField label="Ask to plan a wedding" type="email" required placeholder="The couple's account email" value={email} onChange={setEmail} />
      <Button type="submit" small disabled={action.isBusy}>Send request</Button>
    </form>
  );
}

export function PlannerSchedule() {
  const state = usePlannerData();
  return (
    <Loaded state={state}>{({ events, clashes }) => (
      <>
        <Panel title="Clashes"><ClashList clashes={clashes} /></Panel>
        <Panel title="All events by date">{events.length === 0 ? <EmptyState>No events yet.</EmptyState> : (
          <ol className="divide-y divide-line">{events.map((event) => <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="min-w-0"><b>{event.date}, {event.startTime} to {event.endTime}</b><span className="block">{event.name} · {event.coupleNames}</span><span className="block text-xs text-gray-600">{event.venue}, {event.city}</span></span><span className="flex items-center gap-3"><EventStatusBadge status={event.status} /><Link href={`/planner/weddings/${event.weddingId}`} className="font-bold text-brand-accent">Open wedding</Link></span></li>)}</ol>
        )}</Panel>
      </>
    )}</Loaded>
  );
}

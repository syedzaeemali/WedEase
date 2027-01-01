"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { addDays } from "@/lib/dates";
import { useVendor } from "../vendor-context";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Whole weeks (Monday first) that cover the month. */
function monthGrid(month: string): string[] {
  const first = `${month}-01`;
  const offset = (new Date(`${first}T00:00:00.000Z`).getUTCDay() + 6) % 7;
  const start = addDays(first, -offset);
  const cells = Array.from({ length: 42 }, (_, index) => addDays(start, index));
  return cells[35].startsWith(month) ? cells : cells.slice(0, 35);
}

export function VendorCalendar() {
  const { profile } = useVendor();
  const today = useToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const load = useCallback(() => profile.getCalendar(), [profile]);
  const state = useLiveData(load);
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm({ date: "", reason: "" });
  const move = (days: number) => setMonth(addDays(`${month}-15`, days).slice(0, 7));

  return (
    <Loaded state={state}>{(days) => (
      <>
        <Messages error={action.error} notice={action.notice} />
        <Panel title="Your calendar">
          <div className="mb-4 flex items-center justify-between gap-3"><Button small variant="secondary" onClick={() => move(-30)}>← Earlier</Button><b>{month}</b><Button small variant="secondary" onClick={() => move(30)}>Later →</Button></div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {weekdays.map((name) => <b key={name} className="py-1">{name}</b>)}
            {monthGrid(month).map((date) => {
              const day = days.find((item) => item.date === date);
              const color = day?.kind === "booked" ? "bg-brand text-white" : day ? "bg-amber-100 text-amber-900" : "bg-surface";
              return <div key={date} title={day?.label} className={`min-h-14 overflow-hidden rounded-lg p-1 ${color} ${date.startsWith(month) ? "" : "opacity-40"} ${date === today ? "ring-2 ring-brand-accent" : ""}`}><span className="font-semibold">{Number(date.slice(8))}</span>{day && <span className="block truncate">{day.kind === "booked" ? "Booked" : "Blocked"}</span>}</div>;
            })}
          </div>
        </Panel>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Panel title="Block a date">
            <form className="space-y-4" onSubmit={onSubmit(async () => { if (await action.run(() => profile.blockDate(values.date, values.reason), "Date blocked. Couples cannot request it.")) setValues({ date: "", reason: "" }); })}>
              <TextField label="Date" type="date" required min={today} value={values.date} onChange={set("date")} />
              <TextField label="Reason (only you see it)" maxLength={120} value={values.reason} onChange={set("reason")} />
              <Button type="submit" disabled={action.isBusy}>Block date</Button>
            </form>
          </Panel>
          <Panel title="Booked and blocked dates">
            {days.length === 0 ? <EmptyState>Every date is open.</EmptyState> : <ul className="divide-y divide-line">{days.filter((day) => day.date >= today).map((day) => (
              <li key={`${day.kind}-${day.date}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span><b>{day.date}</b><span className="block text-xs text-gray-600">{day.label}</span></span>
                {day.blockedId ? <Button small variant="secondary" disabled={action.isBusy} aria-label={`Open ${day.date}`} onClick={() => void action.run(() => profile.unblockDate(day.blockedId!), "Date opened.")}>Open again</Button> : <Badge tone="good">Booked</Badge>}</li>
            ))}</ul>}
          </Panel>
        </div>
      </>
    )}</Loaded>
  );
}

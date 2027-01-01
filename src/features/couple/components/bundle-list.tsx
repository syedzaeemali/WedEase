"use client";

import { useCallback, useState } from "react";
import { ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { CheckField, SelectField, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import { useCouple } from "../couple-context";

export function BundleList() {
  const { services, wedding } = useCouple();
  const today = useToday();
  const action = useAction();
  const { values, set, setValues } = useForm({ eventId: "", eventDate: "", guests: "100", hours: "4", acceptOverBudget: false });
  const [failed, setFailed] = useState<string[]>([]);
  const loadEvents = useCallback(() => services.events.list(wedding.id), [services, wedding.id]);
  const { data: events } = useLiveData(loadEvents);
  const { eventDate, guests, hours } = values;
  const load = useCallback(() => services.bundles.list({ eventDate, guests: Number(guests), hours: Number(hours) }), [services, eventDate, guests, hours]);
  const state = useLiveData(load);

  async function choose(bundleId: string) {
    setFailed([]);
    await action.run(async () => {
      const result = await services.bundles.choose(bundleId, { ...values, eventId: values.eventId || null, guests: Number(guests), hours: Number(hours) });
      setFailed(result.failed);
    }, "Requests sent. Each vendor will answer with a quotation.");
  }

  return (
    <>
      <Panel title="When and for how many">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField label="Event" value={values.eventId} options={[{ value: "", label: "No event" }, ...(events ?? []).filter((event) => event.status !== "cancelled").map((event) => ({ value: event.id, label: event.name }))]}
            onChange={(eventId) => setValues({ ...values, eventId, eventDate: events?.find((event) => event.id === eventId)?.date ?? values.eventDate })} />
          <TextField label="Date" type="date" min={today} readOnly={Boolean(values.eventId)} value={eventDate} onChange={set("eventDate")} />
          <TextField label="Guests" type="number" min={1} value={guests} onChange={set("guests")} />
          <TextField label="Hours" type="number" min={1} value={hours} onChange={set("hours")} />
        </div>
        <div className="mt-4"><CheckField label="Send it even if it goes over my budget" checked={values.acceptOverBudget} onChange={set("acceptOverBudget")} /></div>
      </Panel>
      <Messages error={action.error} notice={action.notice} />
      {failed.length > 0 && <Messages error={`Not sent: ${failed.join(" ")}`} />}
      <Loaded state={state}>{(bundles) => bundles.length === 0 ? <EmptyState>No bundle can be booked right now.</EmptyState> : (
        <ul className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">{bundles.map((bundle) => (
          <li key={bundle.id} className="flex flex-col rounded-2xl border border-line bg-white p-5 text-sm shadow-sm">
            <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-bold text-brand">{bundle.name}</h2><Badge tone="good">{`Save ${formatMoney(bundle.listPrice - bundle.bundlePrice)}`}</Badge></div>
            <p className="mt-1 text-gray-600">{bundle.tagline}</p>
            <ul className="my-4 space-y-2">{bundle.services.map((item) => <li key={item.serviceId} className="flex justify-between gap-3"><span>{item.serviceName}<span className="block text-xs text-gray-600">{item.vendorName}</span></span><span className="text-right">{formatMoney(item.price)}<span className="block text-xs text-gray-600">{item.discountPercent}% off</span></span></li>)}</ul>
            <div className="mt-auto"><p className="text-gray-600 line-through">{formatMoney(bundle.listPrice)}</p><p className="mb-4 text-xl font-bold text-brand">{formatMoney(bundle.bundlePrice)}</p>
              <ConfirmButton variant="primary" disabled={action.isBusy || !eventDate} question={`Send ${bundle.services.length} requests for ${eventDate}?`} onConfirm={() => void choose(bundle.id)}>{eventDate ? "Request this bundle" : "Pick a date first"}</ConfirmButton></div>
          </li>
        ))}</ul>
      )}</Loaded>
    </>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { CheckField, SelectField, TextArea, TextField, useForm } from "@/components/ui/form";
import { Picture } from "@/components/ui/image";
import { Panel } from "@/components/ui/panel";
import type { VendorService } from "@/domain/vendor";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import type { VendorDetails } from "@/services/marketplace/vendor-directory-service";
import { PriceLines } from "../../booking/components/money-tables";
import { useCouple } from "../couple-context";

type Choice = { service: VendorService; packageId: string | null };

export function VendorDetailsView({ vendorId }: { vendorId: string }) {
  const { services } = useCouple();
  const load = useCallback(() => services.directory.getDetails(vendorId), [services, vendorId]);
  const state = useLiveData(load);
  const [choice, setChoice] = useState<Choice | null>(null);

  return (
    <>
      <Link href="/couple/vendors" className="text-sm font-bold text-brand-accent">← All vendors</Link>
      <Loaded state={state}>{(details) => (
        <>
          <VendorSummary details={details} />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            <Panel title="Services and packages">
              {details.offers.length === 0 ? <EmptyState>This vendor has no open services right now.</EmptyState> : <div className="space-y-5">{details.offers.map(({ service, packages }) => {
                const select = (packageId: string | null, name: string) => {
                  const selected = choice?.service.id === service.id && choice.packageId === packageId;
                  return <Button small variant={selected ? "primary" : "secondary"} aria-pressed={selected} aria-label={`Select ${name}`} onClick={() => setChoice({ service, packageId })}>{selected ? "Selected" : "Select"}</Button>;
                };
                return (
                  <article key={service.id} className="rounded-xl border border-line p-4 text-sm">
                    <div className="flex gap-4">{service.image && <Picture src={service.image} name={service.name} className="h-20 w-28 shrink-0" />}
                      <div className="min-w-0 flex-1"><h3 className="font-bold text-brand">{service.name}</h3><p className="text-gray-600">{service.description}</p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-3"><p><b>{formatMoney(service.startingPrice)}</b> {service.unit}{service.maxGuests && ` · up to ${service.maxGuests} guests`}</p>{select(null, service.name)}</div></div></div>
                    {packages.length > 0 && <ul className="mt-4 grid gap-3 md:grid-cols-2">{packages.map((item) => (
                      <li key={item.id} className="flex flex-col rounded-xl bg-surface p-4">
                        <h4 className="font-bold">{item.name}</h4><p className="text-xs text-gray-600">{item.duration}</p><p className="mt-1 font-bold text-brand">{formatMoney(item.price)}</p>
                        <ul className="mb-3 mt-2 list-inside list-disc text-xs">{item.features.map((feature) => <li key={feature}>{feature}</li>)}</ul><div className="mt-auto">{select(item.id, `package ${item.name}`)}</div>
                      </li>
                    ))}</ul>}
                  </article>
                );
              })}</div>}
            </Panel>
            <Panel title="Ask for a quotation">
              {choice ? <RequestForm key={`${choice.service.id}-${choice.packageId}`} details={details} choice={choice} /> : <EmptyState>Select a service or package to start.</EmptyState>}
            </Panel>
          </div>
          <Panel title="Reviews">
            {details.reviews.length === 0 ? <EmptyState>No reviews yet.</EmptyState> : <ul className="space-y-3">{details.reviews.map((review) => <li key={review.id} className="rounded-xl bg-surface p-4 text-sm"><b aria-label={`${review.rating} of 5`}>{"★".repeat(review.rating)}</b> {review.coupleName}<p>{review.comment}</p></li>)}</ul>}
          </Panel>
        </>
      )}</Loaded>
    </>
  );
}

function VendorSummary({ details: { vendor, rating, reviews } }: { details: VendorDetails }) {
  return (
    <Panel title={vendor.businessName}>
      <div className="flex flex-wrap gap-5 text-sm"><Picture src={vendor.image} name={vendor.businessName} className="h-24 w-24" />
        <div className="min-w-0 flex-1 space-y-2"><p><Badge>{vendor.category}</Badge> {vendor.city} · {rating ? `★ ${rating} (${reviews.length})` : "No reviews yet"}</p><p>{vendor.description}</p>
          <p className="text-xs text-gray-600">Deposit {vendor.depositPercent}%. If you cancel: {vendor.refundTiers.map((tier) => `${tier.refundPercent}% back at ${tier.daysBefore} days or more`).join(", ") || "no refund"}{vendor.refundTiers.length > 0 && ", then nothing"}.</p></div></div>
    </Panel>
  );
}

function RequestForm({ details, choice: { service, packageId } }: { details: VendorDetails; choice: Choice }) {
  const { services, wedding } = useCouple();
  const today = useToday();
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm({ eventId: "", eventDate: "", quantity: service.unit === "per guest" ? "100" : "4", followsGuests: false, notes: "", acceptOverBudget: false });
  const loadEvents = useCallback(() => services.events.list(wedding.id), [services, wedding.id]);
  const { data: events } = useLiveData(loadEvents);
  const needsQuantity = !packageId && service.unit !== "per event";
  const perGuest = needsQuantity && service.unit === "per guest";
  const { eventId, eventDate, quantity, followsGuests, notes, acceptOverBudget } = values;
  const makeInput = useCallback(() => ({
    vendorId: service.vendorId, serviceId: service.id, packageId, eventId: eventId || null, eventDate, quantity: needsQuantity ? Number(quantity) : 1,
    followsGuests: perGuest && followsGuests, notes, acceptOverBudget,
  }), [service, packageId, eventId, eventDate, quantity, needsQuantity, perGuest, followsGuests, notes, acceptOverBudget]);
  const loadEstimate = useCallback(() => services.bookings.estimate(makeInput()), [services, makeInput]);
  const estimate = useLiveData(loadEstimate);

  function chooseEvent(id: string) {
    const event = events?.find((item) => item.id === id);
    setValues((current) => ({ ...current, eventId: id, eventDate: event?.date ?? current.eventDate, followsGuests: event ? current.followsGuests : false }));
  }

  return (
    <form className="space-y-4" onSubmit={onSubmit(() => action.run(() => services.bookings.request(makeInput()), "Request sent. The vendor will answer with a quotation."))}>
      <p className="text-sm font-bold">{service.name}{packageId && `: ${details.offers.flatMap((offer) => offer.packages).find((item) => item.id === packageId)?.name ?? "removed package"}`}</p>
      <SelectField label="For which event" value={eventId} onChange={chooseEvent} options={[{ value: "", label: "No event, I will pick a date" }, ...(events ?? []).filter((event) => event.status !== "cancelled").map((event) => ({ value: event.id, label: `${event.name}, ${event.date}` }))]} />
      <TextField label="Date" type="date" required min={today} readOnly={Boolean(eventId)} value={eventDate} onChange={set("eventDate")} />
      {details.unavailableDates.includes(eventDate) && <Messages error="This vendor is not free on that date." />}
      {perGuest && eventId && <CheckField label="Use the number of confirmed guests and keep it up to date" checked={followsGuests} onChange={set("followsGuests")} />}
      {needsQuantity && !(perGuest && followsGuests) && <TextField label={perGuest ? "Guests" : "Hours"} type="number" min={1} max={service.maxGuests ?? undefined} required value={quantity} onChange={set("quantity")} />}
      <TextArea label="Notes for the vendor (optional)" maxLength={600} value={notes} onChange={set("notes")} />
      {estimate.error ? <Messages error={estimate.error} /> : estimate.data && <><PriceLines lines={estimate.data.lines} total={estimate.data.total} /><p className="text-xs text-gray-600">This is an estimate. The vendor sends the final price.</p></>}
      <CheckField label="Send it even if it goes over my budget" checked={acceptOverBudget} onChange={set("acceptOverBudget")} />
      <Messages error={action.error} notice={action.notice} />
      <div className="flex flex-wrap gap-3"><Button type="submit" disabled={action.isBusy}>{action.isBusy ? "Sending…" : "Send request"}</Button>{action.notice && <Link href="/couple/bookings" className={buttonClass("secondary")}>My bookings</Link>}</div>
    </form>
  );
}

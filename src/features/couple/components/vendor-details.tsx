"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { localToday } from "@/lib/dates";
import type { BookingRequestInput } from "../../booking/model";
import { useWorkspace } from "../couple-workspace-context";
import type { ServiceOffer } from "../directory-model";
import { formatMoney, type WeddingEvent } from "../model";
import { useCoupleMarketplace } from "../use-couple-marketplace";

const sources = [repositories.vendors, repositories.services, repositories.packages, repositories.bookings];
type Selection = { serviceId: string; packageId: string | null };

export function VendorDetailsView({ vendorId }: { vendorId: string }) {
  const { directory, bookings } = useCoupleMarketplace();
  const { workspace } = useWorkspace();
  const load = useCallback(() => directory.getDetails(vendorId), [directory, vendorId]);
  const { data, error } = useLiveData(load, sources);
  const action = useAction();
  const [selection, setSelection] = useState<Selection | null>(null);

  const backLink = <Link href="/couple/vendors" className="text-sm font-bold text-brand-accent">← All vendors</Link>;
  if (error) return <>{backLink}<Messages error={error} /></>;
  if (!data) return <LoadingState />;
  const { vendor, offers } = data;
  const selectedOffer = offers.find((offer) => offer.service.id === selection?.serviceId);

  async function send(input: Omit<BookingRequestInput, "vendorId">) {
    if (await action.run(() => bookings.request({ ...input, vendorId }), "Booking request sent. The vendor will accept or reject it.")) setSelection(null);
  }

  return (
    <>
      {backLink}
      <Messages error={action.error} notice={action.notice} />
      {action.notice && <Link href="/couple/bookings" className={buttonClass("secondary")}>View my bookings</Link>}
      <Panel title={vendor.businessName}>
        <Badge>{vendor.category}</Badge>
        <p className="mt-3 text-sm text-gray-600">{vendor.city}</p>
        <p className="mt-2 text-sm">{vendor.description}</p>
      </Panel>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Services and packages">
          {offers.length === 0 ? <EmptyState>This vendor has no services open for booking right now.</EmptyState> : (
            <div className="space-y-5">{offers.map((offer) => <OfferCard key={offer.service.id} offer={offer} selection={selection} onSelect={setSelection} />)}</div>
          )}
        </Panel>
        <Panel title="Booking request">
          {!selection || !selectedOffer ? <EmptyState>Choose a service or package to start a request.</EmptyState> : (
            <BookingForm key={`${selection.serviceId}-${selection.packageId}`} vendorName={vendor.businessName} offer={selectedOffer}
              packageId={selection.packageId} events={workspace.events} isBusy={action.isBusy} onSend={send} />
          )}
        </Panel>
      </div>
    </>
  );
}

type OfferCardProps = { offer: ServiceOffer; selection: Selection | null; onSelect: (selection: Selection) => void };

function OfferCard({ offer: { service, packages }, selection, onSelect }: OfferCardProps) {
  const isSelected = (packageId: string | null) => selection?.serviceId === service.id && selection.packageId === packageId;
  return (
    <article className="rounded-xl border border-line p-4">
      <h3 className="font-bold text-brand">{service.name}</h3>
      <p className="mt-1 text-sm text-gray-600">{service.description}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm"><b>{formatMoney(service.startingPrice)}</b> {service.unit}</p>
        <Button small variant="secondary" aria-pressed={isSelected(null)} aria-label={`Select ${service.name} without a package`} onClick={() => onSelect({ serviceId: service.id, packageId: null })}>{isSelected(null) ? "Selected" : "Select service"}</Button>
      </div>
      {packages.length > 0 && (
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {packages.map((item) => (
            <li key={item.id} className={`flex flex-col rounded-xl border p-4 ${isSelected(item.id) ? "border-brand-accent bg-brand-soft" : "border-line bg-surface"}`}>
              <h4 className="font-bold">{item.name}</h4>
              <p className="text-xs text-gray-600">{item.duration}</p>
              <p className="mt-1 font-bold text-brand">{formatMoney(item.price)}</p>
              <ul className="mt-2 list-inside list-disc text-xs">{item.features.map((feature, index) => <li key={index}>{feature}</li>)}</ul>
              <div className="mt-auto pt-3"><Button small aria-pressed={isSelected(item.id)} aria-label={`Select package ${item.name}`} onClick={() => onSelect({ serviceId: service.id, packageId: item.id })}>{isSelected(item.id) ? "Selected" : "Select package"}</Button></div>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

type BookingFormProps = {
  vendorName: string;
  offer: ServiceOffer;
  packageId: string | null;
  events: WeddingEvent[];
  isBusy: boolean;
  onSend: (input: Omit<BookingRequestInput, "vendorId">) => Promise<void>;
};

function BookingForm({ vendorName, offer: { service, packages, bookedDates }, packageId, events, isBusy, onSend }: BookingFormProps) {
  const { pricing } = useCoupleMarketplace();
  const [eventDate, setEventDate] = useState("");
  const [quantityText, setQuantityText] = useState("");
  const selectedPackage = packages.find((item) => item.id === packageId);
  if (packageId && !selectedPackage) return <EmptyState>This package was removed. Choose another one.</EmptyState>;

  const needsQuantity = !selectedPackage && service.unit !== "per event";
  const quantity = needsQuantity ? Number(quantityText) : 1;
  const total = selectedPackage?.price ?? pricing.quote(service, { guestCount: quantity, hours: quantity }).amount;
  const isBooked = bookedDates.includes(eventDate);

  return (
    <form onSubmit={(event: FormEvent) => { event.preventDefault(); void onSend({ serviceId: service.id, packageId, eventDate, quantity }); }} className="space-y-4">
      <Field label="Event date" hint={events.length ? "Pick a date, or use one of your events below." : undefined}>
        <input required type="date" min={localToday()} value={eventDate} onChange={(event) => setEventDate(event.target.value)} className={inputClass} />
      </Field>
      {events.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {events.map((event) => <Button key={event.id} small variant="secondary" aria-pressed={event.date === eventDate} onClick={() => setEventDate(event.date)}>{event.name}</Button>)}
        </div>
      )}
      {isBooked && <Messages error="This service is already booked on that date. Choose another date." />}
      {needsQuantity && (
        <Field label={service.unit === "per guest" ? "Number of guests" : "Number of hours"}>
          <input required type="number" min={1} step={1} value={quantityText} onChange={(event) => setQuantityText(event.target.value)} className={inputClass} />
        </Field>
      )}
      <dl aria-label="Booking summary" className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-xl bg-surface p-4 text-sm [&_dt]:text-gray-600">
        <dt>Vendor</dt><dd>{vendorName}</dd>
        <dt>Service</dt><dd>{service.name}</dd>
        <dt>Package</dt><dd>{selectedPackage?.name ?? "No package"}</dd>
        <dt>Event date</dt><dd>{eventDate || "Not chosen"}</dd>
        <dt>Total price</dt><dd className="font-bold text-brand">{needsQuantity && !quantityText ? "Enter the quantity" : formatMoney(total)}</dd>
      </dl>
      <p className="text-xs text-gray-600">This price is fixed in your request. No payment is taken in WedEase.</p>
      <Button type="submit" disabled={isBusy || isBooked} className="w-full">{isBusy ? "Sending…" : "Send booking request"}</Button>
    </form>
  );
}

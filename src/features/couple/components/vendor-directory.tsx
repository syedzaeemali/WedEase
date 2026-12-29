"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import { vendorCategories, type VendorCategory } from "../../vendor/model";
import type { VendorListing, VendorSearchFilters } from "../directory-model";
import { formatMoney, type WeddingEvent } from "../model";
import { useCoupleMarketplace } from "../use-couple-marketplace";

const sources = [repositories.vendors, repositories.services, repositories.bookings];
const maxCompared = 3;
const emptyFilters: VendorSearchFilters = {
  query: "", category: "All", city: "All", eventDate: "", guestCount: 100, hours: 4, maxPrice: null,
};

function availabilityLabel(isAvailable: boolean | null): string {
  if (isAvailable === null) return "Choose a date";
  return isAvailable ? "Available" : "Booked on this date";
}

export function VendorDirectory({ events }: { events: WeddingEvent[] }) {
  const { directory } = useCoupleMarketplace();
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const load = useCallback(async () => {
    const [listings, cities] = await Promise.all([directory.search(filters), directory.listCities()]);
    return { listings, cities };
  }, [directory, filters]);
  const { data, error } = useLiveData(load, sources);
  const update = (changes: Partial<VendorSearchFilters>) => setDraft((current) => ({ ...current, ...changes }));

  const listings = data?.listings ?? [];
  const compared = comparedIds.flatMap((id) => listings.filter((listing) => listing.vendor.id === id));

  function toggleCompare(vendorId: string) {
    setComparedIds(() => {
      const visibleIds = compared.map((listing) => listing.vendor.id);
      return visibleIds.includes(vendorId) ? visibleIds.filter((id) => id !== vendorId) : [...visibleIds, vendorId].slice(0, maxCompared);
    });
  }

  return (
    <Panel title="Find and compare vendors">
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); setFilters(draft); }} className="grid gap-4 rounded-xl bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field label="Search"><input value={draft.query} onChange={(event) => update({ query: event.target.value })} placeholder="Name or service" className={inputClass} /></Field>
        <Field label="Category">
          <select value={draft.category} onChange={(event) => update({ category: event.target.value as VendorCategory | "All" })} className={inputClass}>
            <option value="All">All categories</option>
            {vendorCategories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </Field>
        <Field label="Location">
          <select value={draft.city} onChange={(event) => update({ city: event.target.value })} className={inputClass}>
            <option value="All">All cities</option>
            {data?.cities.map((city) => <option key={city}>{city}</option>)}
          </select>
        </Field>
        <Field label="Event date">
          <select value={draft.eventDate} onChange={(event) => update({ eventDate: event.target.value })} className={inputClass}>
            <option value="">Any date</option>
            {events.map((event) => <option key={event.id} value={event.date}>{event.name} · {event.date}</option>)}
          </select>
        </Field>
        <Field label="Guests" hint="For per-guest prices"><input required type="number" min={1} value={draft.guestCount || ""} onChange={(event) => update({ guestCount: Number(event.target.value) })} className={inputClass} /></Field>
        <Field label="Hours" hint="For per-hour prices"><input required type="number" min={1} value={draft.hours || ""} onChange={(event) => update({ hours: Number(event.target.value) })} className={inputClass} /></Field>
        <Field label="Maximum estimate (Rs.)" hint="Optional"><input type="number" min={0} value={draft.maxPrice ?? ""} onChange={(event) => update({ maxPrice: event.target.value ? Number(event.target.value) : null })} className={inputClass} /></Field>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-4">
          <Button type="submit">Search vendors</Button>
          <Button variant="secondary" onClick={() => { setDraft(emptyFilters); setFilters(emptyFilters); }}>Clear filters</Button>
          <span className="text-xs text-gray-600">Compare up to {maxCompared} vendors</span>
        </div>
      </form>

      <div className="mt-5 space-y-3">
        <Messages error={error} />
        {!data && !error && <LoadingState />}
        {listings.map((listing) => (
          <VendorCard key={listing.vendor.id} listing={listing} isCompared={compared.includes(listing)}
            canCompare={compared.length < maxCompared} onToggleCompare={() => toggleCompare(listing.vendor.id)} />
        ))}
        {data && listings.length === 0 && <EmptyState>No vendors match these filters.</EmptyState>}
      </div>

      {compared.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-line">
          <table className="min-w-full text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3">
            <caption className="bg-brand-soft px-4 py-3 text-left font-bold text-brand">Vendor comparison</caption>
            <thead className="bg-surface text-xs text-gray-600"><tr><th>Vendor</th><th>Category</th><th>City</th><th>Estimate from</th><th>Availability</th></tr></thead>
            <tbody>
              {compared.map(({ vendor, estimatedPrice, isAvailable }) => (
                <tr key={vendor.id} className="border-t border-line"><td className="font-semibold">{vendor.businessName}</td><td>{vendor.category}</td><td>{vendor.city}</td><td>{formatMoney(estimatedPrice)}</td><td>{availabilityLabel(isAvailable)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-gray-600">Demo vendors. Estimates use each vendor’s own saved prices.</p>
    </Panel>
  );
}

type VendorCardProps = { listing: VendorListing; isCompared: boolean; canCompare: boolean; onToggleCompare: () => void };

function VendorCard({ listing, isCompared, canCompare, onToggleCompare }: VendorCardProps) {
  const { vendor, serviceNames, estimatedPrice, isAvailable } = listing;
  return (
    <article className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line p-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-brand">{vendor.businessName}</h3>
          <Badge>{vendor.category}</Badge>
          {isAvailable !== null && <Badge tone={isAvailable ? "good" : "bad"}>{availabilityLabel(isAvailable)}</Badge>}
        </div>
        <p className="mt-1 text-sm text-gray-600">{vendor.city} · {vendor.description}</p>
        <p className="mt-2 text-xs text-gray-600">Services: {serviceNames.join(", ")}</p>
      </div>
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <p className="text-sm text-gray-600">Estimate from <b className="text-lg text-brand">{formatMoney(estimatedPrice)}</b></p>
        <div className="flex gap-2">
          <Button small variant="secondary" aria-pressed={isCompared} disabled={!isCompared && !canCompare} aria-label={`Compare ${vendor.businessName}`} onClick={onToggleCompare}>{isCompared ? "Remove from compare" : "Compare"}</Button>
          <Link href={`/couple/vendors/${encodeURIComponent(vendor.id)}`} aria-label={`View ${vendor.businessName}`} className={buttonClass("primary", true)}>View details</Link>
        </div>
      </div>
    </article>
  );
}

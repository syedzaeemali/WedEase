"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, Loaded } from "@/components/ui/feedback";
import { SelectField, TextField, useForm } from "@/components/ui/form";
import { Picture } from "@/components/ui/image";
import { Panel } from "@/components/ui/panel";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import type { VendorListing } from "@/services/marketplace/vendor-directory-service";
import { useCouple } from "../couple-context";

const mostCompared = 3;
const blank = { query: "", category: "All", city: "All", eventDate: "", guestCount: "100", hours: "4", maxPrice: "" };
const availability = (listing: VendorListing) => listing.isAvailable === null ? "Pick a date to check" : listing.isAvailable ? "Free" : "Not free";

export function VendorDirectory() {
  const { services, wedding } = useCouple();
  const today = useToday();
  const { values, set, setValues } = useForm(blank);
  const [comparedIds, setComparedIds] = useState<string[]>([]);
  const loadOptions = useCallback(async () => {
    const [cities, budget] = await Promise.all([services.directory.listCities(), services.budget.get(wedding.id)]);
    return { cities, categories: budget.categories };
  }, [services, wedding.id]);
  const { data: options } = useLiveData(loadOptions);
  const load = useCallback(() => services.directory.search({
    ...values, guestCount: Number(values.guestCount), hours: Number(values.hours), maxPrice: values.maxPrice ? Number(values.maxPrice) : null,
  }), [services, values]);
  const state = useLiveData(load);

  return (
    <>
      <Panel title="Find vendors">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextField label="Search" type="search" placeholder="Name or service" value={values.query} onChange={set("query")} />
          <SelectField label="Category" value={values.category} onChange={set("category")} options={["All", ...(options?.categories ?? [])]} />
          <SelectField label="City" value={values.city} onChange={set("city")} options={["All", ...(options?.cities ?? [])]} />
          <TextField label="Event date" type="date" min={today} value={values.eventDate} onChange={set("eventDate")} />
          <TextField label="Guests" type="number" min={1} value={values.guestCount} onChange={set("guestCount")} />
          <TextField label="Hours" type="number" min={1} value={values.hours} onChange={set("hours")} />
          <TextField label="Highest price (Rs.)" type="number" min={1} value={values.maxPrice} onChange={set("maxPrice")} />
          <div className="self-end"><Button variant="secondary" onClick={() => setValues(blank)}>Clear</Button></div>
        </div>
      </Panel>
      <Loaded state={state}>{(listings) => {
        const compared = listings.filter((listing) => comparedIds.includes(listing.vendor.id));
        return (
          <>
            {compared.length > 0 && <Comparison listings={compared} onClear={() => setComparedIds([])} />}
            {listings.length === 0 ? <EmptyState>No vendor matches. Try fewer filters.</EmptyState> : (
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{listings.map((listing) => {
                const { vendor } = listing;
                const isCompared = comparedIds.includes(vendor.id);
                return (
                  <li key={vendor.id} className="flex flex-col rounded-2xl border border-line bg-white p-5 text-sm shadow-sm">
                    <div className="flex gap-4"><Picture src={vendor.image} name={vendor.businessName} className="h-16 w-16 shrink-0" />
                      <div className="min-w-0"><h2 className="font-bold text-brand">{vendor.businessName}</h2><p className="text-xs text-gray-600">{vendor.category} · {vendor.city}</p><p className="text-xs">{listing.rating ? `★ ${listing.rating} (${listing.reviewCount})` : "No reviews yet"}</p></div></div>
                    <p className="mt-3 text-gray-600">{vendor.description}</p>
                    <p className="mt-3">About <b>{formatMoney(listing.estimatedPrice)}</b> with tax</p>
                    <div className="mt-2"><Badge tone={listing.isAvailable === null ? "neutral" : listing.isAvailable ? "good" : "bad"}>{availability(listing)}</Badge></div>
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      <Link href={`/couple/vendors/${vendor.id}`} className={buttonClass("primary", true)} aria-label={`View ${vendor.businessName}`}>View and book</Link>
                      <Button small variant="secondary" aria-pressed={isCompared} disabled={!isCompared && comparedIds.length >= mostCompared}
                        onClick={() => setComparedIds(isCompared ? comparedIds.filter((id) => id !== vendor.id) : [...comparedIds, vendor.id])}>{isCompared ? "Remove from compare" : "Compare"}</Button>
                    </div>
                  </li>
                );
              })}</ul>
            )}
          </>
        );
      }}</Loaded>
    </>
  );
}

function Comparison({ listings, onClear }: { listings: VendorListing[]; onClear: () => void }) {
  const rows: [string, (listing: VendorListing) => string][] = [
    ["Price with tax", (listing) => formatMoney(listing.estimatedPrice)],
    ["On your date", availability],
    ["Rating", (listing) => listing.rating ? `${listing.rating} of 5 (${listing.reviewCount})` : "No reviews yet"],
    ["City", (listing) => listing.vendor.city],
    ["Services", (listing) => listing.serviceNames.join(", ")],
    ["Deposit", (listing) => `${listing.vendor.depositPercent}%`],
    ["Peak surcharge", (listing) => listing.vendor.peakSurchargePercent ? `${listing.vendor.peakSurchargePercent}%` : "None"],
    ["If you cancel", (listing) => listing.vendor.refundTiers.map((tier) => `${tier.refundPercent}% back at ${tier.daysBefore}+ days`).join("; ") || "No refund"],
  ];
  return (
    <Panel title="Compare">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[32rem] text-left text-sm [&_td]:p-3 [&_th]:p-3">
          <thead><tr><td />{listings.map((listing) => <th key={listing.vendor.id} scope="col" className="text-brand">{listing.vendor.businessName}</th>)}</tr></thead>
          <tbody>{rows.map(([label, show]) => <tr key={label} className="border-t border-line align-top"><th scope="row" className="font-medium">{label}</th>{listings.map((listing) => <td key={listing.vendor.id}>{show(listing)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <Button small variant="secondary" className="mt-4" onClick={onClear}>Clear comparison</Button>
    </Panel>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import type { WeddingEvent } from "../model";
import type { VendorCategory, VendorListing, VendorSearchFilters } from "../vendor-model";
import { formatMoney } from "../model";

const categories: VendorCategory[] = ["Venue", "Catering", "Photography", "Decoration", "Music"];
const cities = ["Islamabad", "Karachi", "Lahore"];
const emptyFilters: VendorSearchFilters = {
  query: "",
  category: "All",
  city: "All",
  eventDate: "",
  guestCount: 100,
  maxPrice: null,
};

function pricingDescription(listing: VendorListing) {
  const vendor = listing.vendor;
  if (vendor.pricingModel === "perGuest") return `${formatMoney(vendor.basePrice)} per guest`;
  if (vendor.pricingModel === "perHour") return `${formatMoney(vendor.basePrice)} per hour · ${vendor.minimumHours} hour minimum`;
  return "Flat rate";
}

export function VendorDirectory({
  events,
  onSearch,
}: {
  events: WeddingEvent[];
  onSearch: (filters: VendorSearchFilters) => Promise<VendorListing[]>;
}) {
  const [filters, setFilters] = useState<VendorSearchFilters>(emptyFilters);
  const [results, setResults] = useState<VendorListing[]>([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void onSearch(emptyFilters)
      .then((listings) => { if (active) setResults(listings); })
      .catch((failure: unknown) => { if (active) setSearchError(failure instanceof Error ? failure.message : "Vendor listings could not be loaded."); })
      .finally(() => { if (active) setIsSearching(false); });
    return () => { active = false; };
  }, [onSearch]);

  async function runSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSearching(true);
    setSearchError(null);
    try {
      setResults(await onSearch(filters));
    } catch (failure) {
      setSearchError(failure instanceof Error ? failure.message : "Vendor search could not be completed.");
    } finally {
      setIsSearching(false);
    }
  }

  function updateFilters(update: Partial<VendorSearchFilters>) {
    setFilters((current) => ({ ...current, ...update }));
  }

  function toggleCompare(vendorId: string) {
    setSelectedVendorIds((current) => current.includes(vendorId)
      ? current.filter((id) => id !== vendorId)
      : current.length < 3 ? [...current, vendorId] : current);
  }

  const compared = selectedVendorIds.map((id) => results.find((listing) => listing.vendor.id === id)).filter((item): item is VendorListing => Boolean(item));

  return (
    <Panel title="Find and compare vendors">
      <p className="mb-5 text-sm text-gray-600">Search the seeded demo directory by service, location, estimated price, and availability for an event date.</p>
      <form onSubmit={(event) => void runSearch(event)} className="grid gap-3 rounded-xl bg-[#FAF8FC] p-4 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Search
          <input value={filters.query} onChange={(event) => updateFilters({ query: event.target.value })} placeholder="Name or service" className="rounded-lg border border-[#E5D8ED] bg-white p-2.5 text-sm font-normal text-[#30243A]" />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Category
          <select value={filters.category} onChange={(event) => updateFilters({ category: event.target.value as VendorSearchFilters["category"] })} className="rounded-lg border border-[#E5D8ED] bg-white p-2.5 text-sm font-normal text-[#30243A]">
            <option value="All">All categories</option>
            {categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Location
          <select value={filters.city} onChange={(event) => updateFilters({ city: event.target.value })} className="rounded-lg border border-[#E5D8ED] bg-white p-2.5 text-sm font-normal text-[#30243A]">
            <option value="All">All cities</option>
            {cities.map((city) => <option key={city}>{city}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Event date (availability check)
          <select value={filters.eventDate} onChange={(event) => updateFilters({ eventDate: event.target.value })} className="rounded-lg border border-[#E5D8ED] bg-white p-2.5 text-sm font-normal text-[#30243A]">
            <option value="">Choose a date</option>
            {events.map((event) => <option key={event.id} value={event.date}>{event.name} · {event.date}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Guest count for estimate
          <input type="number" min={1} max={10000} value={filters.guestCount} onChange={(event) => updateFilters({ guestCount: Number(event.target.value) })} className="rounded-lg border border-[#E5D8ED] bg-white p-2.5 text-sm font-normal text-[#30243A]" />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-gray-600">Maximum estimated price (Rs., optional)
          <input type="number" min={0} value={filters.maxPrice ?? ""} onChange={(event) => updateFilters({ maxPrice: event.target.value ? Number(event.target.value) : null })} className="rounded-lg border border-[#E5D8ED] bg-white p-2.5 text-sm font-normal text-[#30243A]" />
        </label>
        <div className="flex items-end sm:col-span-2 xl:col-span-3">
          <button disabled={isSearching} className="rounded-xl bg-[#51265F] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{isSearching ? "Searching…" : "Search vendors"}</button>
          <span className="ml-3 text-xs text-gray-500">Compare up to 3 vendors</span>
        </div>
      </form>

      {searchError && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{searchError}</p>}
      <div className="mt-5 space-y-3">
        {results.map((listing) => {
          const selected = selectedVendorIds.includes(listing.vendor.id);
          return (
            <article key={listing.vendor.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#E9DDEF] p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-[#51265F]">{listing.vendor.name}</h3>
                  <span className="rounded-full bg-[#F3E7F8] px-2.5 py-1 text-xs font-semibold text-[#6C3A80]">{listing.vendor.category}</span>
                  <span className="text-xs text-gray-500">★ {listing.vendor.rating.toFixed(1)}</span>
                </div>
                <p className="mt-1 text-sm text-gray-600">{listing.vendor.city} · {listing.vendor.description}</p>
                <p className="mt-2 text-xs text-gray-500">{pricingDescription(listing)}{listing.hasPeakSurcharge ? ` · includes ${listing.vendor.peakSeasonSurchargePercent}% peak-date surcharge` : ""}</p>
                {listing.isAvailable !== null && <p className={`mt-2 text-xs font-semibold ${listing.isAvailable ? "text-emerald-700" : "text-rose-700"}`}>{listing.isAvailable ? "Available for selected event date" : "Unavailable for selected event date"}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <p className="text-lg font-bold text-[#51265F]">{formatMoney(listing.estimatedPrice)}</p>
                <button type="button" aria-pressed={selected} disabled={!selected && selectedVendorIds.length >= 3} onClick={() => toggleCompare(listing.vendor.id)} className="rounded-lg border border-[#B68AD0] px-3 py-2 text-xs font-semibold text-[#51265F] disabled:opacity-40">{selected ? "Remove from compare" : "Compare"}</button>
              </div>
            </article>
          );
        })}
        {!isSearching && results.length === 0 && <p className="rounded-xl bg-[#FAF8FC] p-4 text-sm text-gray-600">No vendors match these filters.</p>}
      </div>

      {compared.length > 0 && (
        <div className="mt-6 overflow-x-auto rounded-xl border border-[#E9DDEF]">
          <table className="min-w-full text-left text-sm">
            <caption className="bg-[#F6ECFA] px-4 py-3 text-left font-bold text-[#51265F]">Vendor comparison</caption>
            <thead className="bg-[#FAF8FC] text-xs text-gray-600"><tr><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">City</th><th className="px-4 py-3">Estimated total</th><th className="px-4 py-3">Availability</th><th className="px-4 py-3">Rating</th></tr></thead>
            <tbody>
              {compared.map((listing) => <tr key={listing.vendor.id} className="border-t border-[#E9DDEF]"><td className="px-4 py-3 font-semibold">{listing.vendor.name}</td><td className="px-4 py-3">{listing.vendor.category}</td><td className="px-4 py-3">{listing.vendor.city}</td><td className="px-4 py-3">{formatMoney(listing.estimatedPrice)}</td><td className="px-4 py-3">{listing.isAvailable === null ? "Choose a date" : listing.isAvailable ? "Available" : "Unavailable"}</td><td className="px-4 py-3">★ {listing.vendor.rating.toFixed(1)}</td></tr>)}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-gray-500">Sample vendor data and estimates are for local planning only. No booking is created from this screen.</p>
    </Panel>
  );
}

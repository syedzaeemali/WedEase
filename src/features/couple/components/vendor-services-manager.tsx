"use client";

import { useState, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import { formatMoney, type WeddingEvent } from "../model";
import {
  getBundlePriceSummary,
  type BundlePackage,
  type CoupleEngagementState,
  type ComplaintCategory,
  type VendorComplaintInput,
} from "../engagement-model";
import { VendorDirectory } from "./vendor-directory";
import type { VendorListing, VendorSearchFilters } from "../vendor-model";

type VendorServicesManagerProps = {
  bundles: BundlePackage[];
  engagement: CoupleEngagementState;
  events: WeddingEvent[];
  isBusy: boolean;
  onSearchVendors: (filters: VendorSearchFilters) => Promise<VendorListing[]>;
  onSelectBundle: (bundleId: string | null) => Promise<boolean>;
  onFileComplaint: (input: VendorComplaintInput) => Promise<boolean>;
};

const complaintCategories: ComplaintCategory[] = [
  "Service quality",
  "Billing or payment",
  "Communication",
  "Agreement or cancellation",
  "Other",
];

const blankComplaint: VendorComplaintInput = {
  vendorName: "",
  eventName: "",
  category: "Service quality",
  details: "",
};

export function VendorServicesManager({
  bundles,
  engagement,
  events,
  isBusy,
  onSearchVendors,
  onSelectBundle,
  onFileComplaint,
}: VendorServicesManagerProps) {
  const [draft, setDraft] = useState(blankComplaint);
  const [submitted, setSubmitted] = useState(false);
  const selectedBundle = bundles.find((bundle) => bundle.id === engagement.selectedPackageId);

  async function submitComplaint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await onFileComplaint(draft);
    if (saved) {
      setDraft(blankComplaint);
      setSubmitted(true);
    }
  }

  return (
    <div className="space-y-6">
      <VendorDirectory events={events} onSearch={onSearchVendors} />
      <Panel title="Bundled packages">
        <p className="mb-5 text-sm text-gray-600">
          Compare sample service bundles and their discount. Choosing a package records your preference; it does not send a booking request.
        </p>
        <div className="grid gap-4 xl:grid-cols-3">
          {bundles.map((bundle) => {
            const price = getBundlePriceSummary(bundle);
            const isSelected = engagement.selectedPackageId === bundle.id;
            return (
              <article key={bundle.id} className={`flex flex-col rounded-2xl border p-5 ${isSelected ? "border-[#8951A3] bg-[#FAF4FD] ring-2 ring-[#E9D8F1]" : "border-[#E9DDEF] bg-white"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-[#51265F]">{bundle.name}</h3>
                    <p className="mt-1 text-sm text-gray-600">{bundle.tagline}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#F3E7F8] px-3 py-1 text-xs font-bold text-[#6C3A80]">
                    {bundle.discountPercent}% off
                  </span>
                </div>

                <ul className="my-5 flex-1 space-y-3">
                  {bundle.services.map((service) => (
                    <li key={`${bundle.id}-${service.category}`} className="flex justify-between gap-3 border-b border-gray-100 pb-2 text-sm">
                      <span><b className="block">{service.category}</b><span className="text-xs text-gray-500">{service.description}</span></span>
                      <span className="shrink-0 text-gray-600">{formatMoney(service.listPrice)}</span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1 border-t border-[#E9DDEF] pt-3 text-sm">
                  <p className="flex justify-between"><span>Individual total</span><span>{formatMoney(price.listPrice)}</span></p>
                  <p className="flex justify-between font-semibold text-emerald-700"><span>Bundle savings</span><span>−{formatMoney(price.discountAmount)}</span></p>
                  <p className="flex justify-between pt-1 text-base font-bold text-[#51265F]"><span>Bundle total</span><span>{formatMoney(price.totalPrice)}</span></p>
                </div>

                <button
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isBusy}
                  onClick={() => void onSelectBundle(isSelected ? null : bundle.id)}
                  className="mt-4 rounded-xl bg-[#51265F] px-4 py-3 text-sm font-semibold text-white hover:bg-[#673178] disabled:cursor-wait disabled:opacity-60"
                >
                  {isSelected ? "Selected — remove selection" : "Choose this package"}
                </button>
              </article>
            );
          })}
        </div>
        {selectedBundle && (
          <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
            {selectedBundle.name} is saved as your preferred package.
          </p>
        )}
      </Panel>

      <Panel title="File a vendor complaint">
        <p className="mb-5 text-sm text-gray-600">
          Describe the issue clearly. Your complaint is saved in this browser with an Open status; Admin portal handoff is a separate team integration.
        </p>
        <form onSubmit={(event) => void submitComplaint(event)} className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">
            Vendor name <span className="text-rose-600" aria-hidden="true">*</span>
            <input
              required
              maxLength={120}
              value={draft.vendorName}
              onChange={(event) => { setDraft({ ...draft, vendorName: event.target.value }); setSubmitted(false); }}
              placeholder="Enter the vendor or business name"
              className="rounded-xl border border-[#E5D8ED] p-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Related event (optional)
            <input
              maxLength={120}
              value={draft.eventName}
              onChange={(event) => { setDraft({ ...draft, eventName: event.target.value }); setSubmitted(false); }}
              placeholder="For example, Mehndi"
              className="rounded-xl border border-[#E5D8ED] p-3 font-normal"
            />
          </label>
          <label className="grid gap-1 text-sm font-medium md:col-span-2">
            Complaint category
            <select
              value={draft.category}
              onChange={(event) => { setDraft({ ...draft, category: event.target.value as ComplaintCategory }); setSubmitted(false); }}
              className="rounded-xl border border-[#E5D8ED] bg-white p-3 font-normal"
            >
              {complaintCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium md:col-span-2">
            What happened? <span className="text-rose-600" aria-hidden="true">*</span>
            <textarea
              required
              minLength={20}
              maxLength={1200}
              rows={5}
              value={draft.details}
              onChange={(event) => { setDraft({ ...draft, details: event.target.value }); setSubmitted(false); }}
              placeholder="Include the relevant dates and what resolution you are requesting."
              className="resize-y rounded-xl border border-[#E5D8ED] p-3 font-normal"
            />
            <span className="text-xs font-normal text-gray-500">20–1200 characters</span>
          </label>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <button disabled={isBusy} className="rounded-xl bg-[#51265F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#673178] disabled:cursor-wait disabled:opacity-60">
              {isBusy ? "Saving…" : "Submit complaint"}
            </button>
            {submitted && <span role="status" className="text-sm font-medium text-emerald-700">Complaint saved.</span>}
          </div>
        </form>

        <div className="mt-8">
          <h3 className="mb-3 text-lg font-bold text-[#51265F]">Your complaints</h3>
          {engagement.complaints.length === 0 ? (
            <p className="rounded-xl bg-[#FAF8FC] p-4 text-sm text-gray-600">No complaints filed yet.</p>
          ) : (
            <ul className="space-y-3">
              {engagement.complaints.map((complaint) => (
                <li key={complaint.id} className="rounded-xl border border-[#E9DDEF] bg-[#FAF8FC] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-bold text-[#51265F]">{complaint.vendorName}</h4>
                      <p className="mt-1 text-xs text-gray-500">
                        {complaint.category}{complaint.eventName ? ` · ${complaint.eventName}` : ""} · {new Date(complaint.filedAt).toLocaleString("en-PK")}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">{complaint.status}</span>
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{complaint.details}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>
    </div>
  );
}

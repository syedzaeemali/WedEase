"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { vendorStatuses, type VendorProfile, type VendorStatus } from "../../vendor/model";
import { useAdminPortal } from "../use-admin-portal";

const sources = [repositories.vendors];

export function VendorManagement() {
  const portal = useAdminPortal();
  const load = useCallback(() => portal.vendors.list(), [portal]);
  const { data: vendors, error } = useLiveData(load, sources);
  const action = useAction();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<VendorStatus | "all">("all");

  function toggle(vendor: VendorProfile) {
    const next = vendor.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !window.confirm(`Hide ${vendor.businessName} from couples? Existing bookings are kept.`)) return;
    void action.run(() => portal.vendors.setStatus(vendor.id, next), next === "active" ? "Vendor listing activated." : "Vendor listing deactivated.");
  }

  if (error) return <Messages error={error} />;
  if (!vendors) return <LoadingState />;
  const visible = vendors.filter((vendor) => (status === "all" || vendor.status === status) &&
    `${vendor.businessName} ${vendor.category} ${vendor.city}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Vendors">
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <Field label="Search"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, category or city" className={inputClass} /></Field>
          <Field label="Listing status">
            <select value={status} onChange={(event) => setStatus(event.target.value as VendorStatus | "all")} className={`${inputClass} capitalize`}>
              <option value="all">All</option>
              {vendorStatuses.map((item) => <option key={item}>{item}</option>)}
            </select>
          </Field>
        </div>
        {visible.length === 0 ? <EmptyState>No vendors match these filters.</EmptyState> : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {visible.map((vendor) => (
              <li key={vendor.id} className="rounded-xl border border-line p-4 text-sm">
                <div className="flex items-start justify-between gap-3"><h3 className="min-w-0 break-words font-bold text-brand">{vendor.businessName}</h3><Badge tone={vendor.status === "active" ? "good" : "bad"}>{vendor.status}</Badge></div>
                <p>{vendor.category} · {vendor.city}</p>
                <p className="mt-2 break-words text-gray-600">{vendor.ownerName} · {vendor.email} · {vendor.phone}</p>
                <Button small className="mt-3" variant={vendor.status === "active" ? "danger" : "secondary"} disabled={action.isBusy} aria-label={`${vendor.status === "active" ? "Deactivate" : "Activate"} ${vendor.businessName}`} onClick={() => toggle(vendor)}>{vendor.status === "active" ? "Deactivate" : "Activate"}</Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-gray-600">Vendors edit their own profiles in the Vendor Portal.</p>
      </Panel>
    </>
  );
}

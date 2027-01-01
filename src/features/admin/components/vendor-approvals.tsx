"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextField } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { vendorLifecycle, vendorStatuses, type VendorProfile, type VendorStatus } from "@/domain/vendor";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useAdmin } from "../admin-context";

const tones: Record<VendorStatus, "good" | "bad" | "warning" | "info"> = { registered: "warning", "under review": "info", approved: "good", rejected: "bad", suspended: "bad" };
const labels: Record<VendorStatus, string> = { registered: "Register", "under review": "Start review", approved: "Approve", rejected: "Reject", suspended: "Suspend" };

export function VendorApprovals() {
  const { accounts } = useAdmin();
  const load = useCallback(() => accounts.listVendors(), [accounts]);
  const state = useLiveData(load);
  const action = useAction();
  const [status, setStatus] = useState("All");
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Vendors">
        <SelectField label="Status" className="mb-4 max-w-xs" value={status} onChange={setStatus} options={["All", ...vendorStatuses]} />
        <Loaded state={state}>{(vendors) => {
          const shown = vendors.filter((vendor) => status === "All" || vendor.status === status).sort((left, right) => vendorStatuses.indexOf(left.status) - vendorStatuses.indexOf(right.status));
          return shown.length === 0 ? <EmptyState>No vendor has this status.</EmptyState> : <ul className="grid gap-4 lg:grid-cols-2">{shown.map((vendor) => (
            <VendorCard key={`${vendor.id}-${vendor.status}`} vendor={vendor} isBusy={action.isBusy} onMove={(next, reason) => void action.run(() => accounts.setVendorStatus(vendor.id, next, reason), `${vendor.businessName} is now ${next}.`)} />
          ))}</ul>;
        }}</Loaded>
      </Panel>
    </>
  );
}

function VendorCard({ vendor, isBusy, onMove }: { vendor: VendorProfile; isBusy: boolean; onMove: (status: VendorStatus, reason: string) => void }) {
  const [reason, setReason] = useState("");
  const moves = vendorLifecycle[vendor.status];
  const needsReason = (status: VendorStatus) => status === "rejected" || status === "suspended";
  return (
    <li className="space-y-3 rounded-xl border border-line p-4 text-sm">
      <div className="flex items-start justify-between gap-3"><h3 className="font-bold text-brand">{vendor.businessName}</h3><Badge tone={tones[vendor.status]}>{vendor.status}</Badge></div>
      <p className="text-gray-600">{vendor.category} · {vendor.city} · {vendor.ownerName} · {vendor.email} · {vendor.phone}</p>
      <p>{vendor.description}</p>
      {vendor.statusReason && <p>Reason: {vendor.statusReason}</p>}
      {moves.some(needsReason) && <TextField label="Reason for the vendor (needed to reject or suspend)" maxLength={300} value={reason} onChange={setReason} />}
      <div className="flex flex-wrap gap-2">{moves.map((status) => needsReason(status)
        ? <ConfirmButton key={status} small disabled={isBusy || !reason.trim()} aria-label={`${labels[status]} ${vendor.businessName}`} question={`${labels[status]} ${vendor.businessName}?`} onConfirm={() => onMove(status, reason)}>{labels[status]}</ConfirmButton>
        : <Button key={status} small disabled={isBusy} aria-label={`${labels[status]} ${vendor.businessName}`} onClick={() => onMove(status, "")}>{labels[status]}</Button>)}</div>
    </li>
  );
}

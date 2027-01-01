"use client";

import { useState, type ReactNode } from "react";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { SelectField } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { complaintStatuses, type Complaint } from "@/domain/platform";
import { formatTime } from "@/lib/dates";

/** The same complaint record for the couple, the vendor and the admin. Each portal adds its own action. */
export function ComplaintList({ complaints, empty, children }: { complaints: Complaint[]; empty: string; children?: (complaint: Complaint) => ReactNode }) {
  const [status, setStatus] = useState("All");
  const shown = complaints.filter((complaint) => status === "All" || complaint.status === status);
  return (
    <Panel title="Complaints">
      {complaints.length === 0 ? <EmptyState>{empty}</EmptyState> : (
        <>
          <SelectField label="Status" className="mb-4 max-w-xs" value={status} onChange={setStatus} options={["All", ...complaintStatuses]} />
          <ul className="space-y-4">{shown.map((complaint) => (
            <li key={complaint.id} className="space-y-2 rounded-xl border border-line p-4 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-3"><h3 className="font-bold text-brand">{complaint.coupleName} about {complaint.vendorName}</h3><Badge tone={complaint.status === "Resolved" ? "good" : complaint.status === "Open" ? "bad" : "warning"}>{complaint.status}</Badge></div>
              <p className="text-xs text-gray-600">{complaint.category} · {formatTime(complaint.createdAt)}</p>
              <p className="break-words">{complaint.details}</p>
              {complaint.vendorReply && <p className="rounded-lg bg-surface p-3"><b>Vendor:</b> {complaint.vendorReply}</p>}
              {complaint.adminResponse && <p className="rounded-lg bg-brand-soft p-3"><b>Admin:</b> {complaint.adminResponse}</p>}
              {children?.(complaint)}
            </li>
          ))}{shown.length === 0 && <li><EmptyState>No complaint has this status.</EmptyState></li>}</ul>
        </>
      )}
    </Panel>
  );
}

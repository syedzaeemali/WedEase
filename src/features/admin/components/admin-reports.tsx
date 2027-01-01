"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { BarList, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { TextArea, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import type { Complaint } from "@/domain/platform";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatTime } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { ComplaintList } from "../../portal/complaint-list";
import { useAdmin } from "../admin-context";

export function AdminReports() {
  const { reports } = useAdmin();
  const { values, set } = useForm({ from: "", to: "" });
  const load = useCallback(() => reports.getReport(values), [reports, values]);
  const state = useLiveData(load);
  return (
    <>
      <Panel title="Event dates"><div className="grid gap-4 sm:grid-cols-2"><TextField label="From" type="date" value={values.from} onChange={set("from")} /><TextField label="To" type="date" value={values.to} onChange={set("to")} /></div></Panel>
      <Loaded state={state}>{(report) => (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Panel title="Money received by category"><BarList rows={report.revenueByCategory} format={formatMoney} empty="No payments in this period." /></Panel>
          <Panel title="Top vendors"><BarList rows={report.topVendors.map((row) => ({ ...row, note: `${row.bookings} ${row.bookings === 1 ? "booking" : "bookings"}` }))} format={formatMoney} empty="No payments in this period." /></Panel>
          <Panel title="Requests by month"><BarList rows={report.bookingsByMonth} empty="No requests in this period." /></Panel>
          <Panel title="Bookings by status"><BarList rows={report.bookingsByStatus.filter((row) => row.value > 0)} empty="No bookings in this period." /></Panel>
        </div>
      )}</Loaded>
    </>
  );
}

export function AuditLog() {
  const { reports } = useAdmin();
  const load = useCallback(() => reports.listAudit(), [reports]);
  const state = useLiveData(load);
  return (
    <Panel title="Approvals, suspensions and rule changes"><Loaded state={state}>{(entries) => entries.length === 0 ? <EmptyState>Nothing has been recorded yet.</EmptyState> : <ul className="divide-y divide-line">{entries.map((entry) => (
      <li key={entry.id} className="py-3 text-sm"><b>{entry.action}</b>: {entry.targetName}<span className="block text-xs text-gray-600">{entry.actorName} · {formatTime(entry.createdAt)}</span></li>
    ))}</ul>}</Loaded></Panel>
  );
}

export function AdminComplaints() {
  const { complaints: service } = useAdmin();
  const load = useCallback(() => service.list(), [service]);
  const state = useLiveData(load);
  const action = useAction();
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Loaded state={state}>{(complaints) => <ComplaintList complaints={complaints} empty="No complaints.">{(complaint) => complaint.status === "Open"
        ? <Button small disabled={action.isBusy} onClick={() => void action.run(() => service.startReview(complaint.id), "The complaint is in review.")}>Start review</Button>
        : complaint.status === "In Review" && <ResolveForm complaint={complaint} isBusy={action.isBusy} onResolve={(text) => void action.run(() => service.resolve(complaint.id, text), "Complaint resolved.")} />}</ComplaintList>}</Loaded>
    </>
  );
}

function ResolveForm({ complaint, isBusy, onResolve }: { complaint: Complaint; isBusy: boolean; onResolve: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onResolve(text); }}>
      <TextArea label={`Your decision for ${complaint.coupleName}`} required rows={2} maxLength={600} value={text} onChange={setText} /><Button type="submit" small disabled={isBusy}>Resolve</Button>
    </form>
  );
}

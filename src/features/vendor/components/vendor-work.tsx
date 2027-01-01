"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { BarList, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { TextArea } from "@/components/ui/form";
import { MetricCard, Panel } from "@/components/ui/panel";
import type { Complaint } from "@/domain/platform";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { ComplaintList } from "../../portal/complaint-list";
import { TaskButtons, TaskStatusBadge } from "../../wedding/components/task-manager";
import { useVendor } from "../vendor-context";

export function VendorTasks() {
  const { tasks: service } = useVendor();
  const load = useCallback(() => service.listForVendor(), [service]);
  const state = useLiveData(load);
  const action = useAction();
  return (
    <Panel title="Tasks given to you">
      <Messages error={action.error} notice={action.notice} />
      <Loaded state={state}>{(tasks) => tasks.length === 0 ? <EmptyState>No couple or planner gave you a task yet.</EmptyState> : <ul className="divide-y divide-line">{tasks.map((task) => (
        <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"><span><b>{task.title}</b><span className="block text-xs text-gray-600">{task.coupleNames}{task.deadline && ` · due ${task.deadline}`}</span></span>
          <span className="flex flex-wrap items-center gap-2"><TaskStatusBadge status={task.shownStatus} /><TaskButtons task={task} isBusy={action.isBusy} onChange={(status) => void action.run(() => service.setStatus(task.id, status), "Task updated.")} /></span></li>
      ))}</ul>}</Loaded>
    </Panel>
  );
}

export function VendorEarnings() {
  const { bookings } = useVendor();
  const load = useCallback(() => bookings.getEarnings(), [bookings]);
  const state = useLiveData(load);
  return (
    <Loaded state={state}>{({ received, expected, completed, byMonth }) => (
      <>
        <section className="grid gap-4 sm:grid-cols-3">
          <MetricCard label="Received after refunds" value={formatMoney(received)} icon="◉" tone="#E5F0E5" />
          <MetricCard label="Still to come" value={formatMoney(expected)} icon="▤" tone="#FFF0DF" />
          <MetricCard label="Completed bookings" value={completed.length} icon="☑" tone="#F1E5F8" />
        </section>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Panel title="Received by month"><BarList rows={byMonth.map((row) => ({ name: row.month, value: row.amount }))} format={formatMoney} empty="No payments yet." /></Panel>
          <Panel title="Completed bookings">{completed.length === 0 ? <EmptyState>None yet.</EmptyState> : <ul className="divide-y divide-line">{completed.map((booking) => <li key={booking.id} className="flex justify-between gap-3 py-3 text-sm"><span><b>{booking.coupleName}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span>{formatMoney(booking.totalPrice)}</li>)}</ul>}</Panel>
        </div>
      </>
    )}</Loaded>
  );
}

export function VendorComplaints() {
  const { complaints: service } = useVendor();
  const load = useCallback(() => service.list(), [service]);
  const state = useLiveData(load);
  const action = useAction();
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Loaded state={state}>{(complaints) => <ComplaintList complaints={complaints} empty="No complaints about your business.">{(complaint) => complaint.status !== "Resolved" && (
        <ReplyForm complaint={complaint} isBusy={action.isBusy} onSend={(text) => void action.run(() => service.reply(complaint.id, text), "Reply saved. The couple and the admin can read it.")} />
      )}</ComplaintList>}</Loaded>
    </>
  );
}

function ReplyForm({ complaint, isBusy, onSend }: { complaint: Complaint; isBusy: boolean; onSend: (text: string) => void }) {
  const [text, setText] = useState(complaint.vendorReply ?? "");
  return (
    <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); onSend(text); }}>
      <TextArea label="Your side of the story" required rows={2} maxLength={600} value={text} onChange={setText} />
      <Button type="submit" small disabled={isBusy}>{complaint.vendorReply ? "Update reply" : "Send reply"}</Button>
    </form>
  );
}

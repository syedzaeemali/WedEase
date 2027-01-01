"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Loaded } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { useAdmin } from "../admin-context";

export function AdminDashboard() {
  const { reports } = useAdmin();
  const load = useCallback(() => reports.getSummary(), [reports]);
  const state = useLiveData(load);
  return (
    <Loaded state={state}>{(summary) => (
      <>
        <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <MetricCard label="Couples" value={summary.customers} icon="♡" tone="#FBE6ED" />
          <MetricCard label="Approved vendors" value={summary.vendors} icon="✦" tone="#F1E5F8" />
          <MetricCard label="Planners" value={summary.planners} icon="♙" tone="#E5F0E5" />
          <MetricCard label="Weddings" value={summary.weddings} icon="▦" tone="#FFF0DF" />
          <MetricCard label="Bookings" value={summary.bookings} icon="▤" tone="#F1E5F8" />
          <MetricCard label="Money received by vendors" value={formatMoney(summary.revenue)} icon="◉" tone="#E5F0E5" />
        </section>
        <Panel title="Needs your attention">
          <ul className="space-y-3 text-sm">
            <li><Link href="/admin/vendors" className="font-bold text-brand-accent">{summary.waitingVendors} vendor {summary.waitingVendors === 1 ? "registration" : "registrations"} to review →</Link></li>
            <li><Link href="/admin/complaints" className="font-bold text-brand-accent">{summary.openComplaints} open {summary.openComplaints === 1 ? "complaint" : "complaints"} →</Link></li>
          </ul>
        </Panel>
      </>
    )}</Loaded>
  );
}

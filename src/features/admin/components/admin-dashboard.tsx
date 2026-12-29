"use client";

import Link from "next/link";
import { useCallback } from "react";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import { useAdminPortal } from "../use-admin-portal";
import { AuditList } from "./audit-history";

const sources = [repositories.users, repositories.vendors, repositories.bookings, repositories.audit];

export function AdminDashboard() {
  const portal = useAdminPortal();
  const load = useCallback(async () => {
    const [report, audit] = await Promise.all([portal.reports.getReport(), portal.audit.list()]);
    return { report, audit };
  }, [portal]);
  const { data, error } = useLiveData(load, sources);

  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  const { report, audit } = data;
  return (
    <>
      <p className="text-sm text-gray-600">All figures are counted from the demo records saved in this browser.</p>
      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard label="Couples" value={report.usersByRole.couple} icon="♡" tone="#FBE6ED" />
        <MetricCard label="Vendor Accounts" value={report.usersByRole.vendor} icon="✦" tone="#F1E5F8" />
        <MetricCard label="Planners" value={report.usersByRole.planner} icon="▦" tone="#E5F0E5" />
        <MetricCard label="Active Vendor Listings" value={report.activeVendors} icon="☑" tone="#E5F0E5" />
        <MetricCard label="Total Bookings" value={report.bookings} icon="▤" tone="#FFF0DF" />
        <MetricCard label="Inactive Users" value={report.inactiveUsers} icon="♙" tone="#F1F1F1" />
      </section>
      <Panel title="Recent admin changes">
        {audit.length === 0 ? <EmptyState>No admin changes yet.</EmptyState> : <AuditList entries={audit.slice(0, 5)} />}
        <Link href="/admin/audit" className="mt-5 inline-block text-sm font-bold text-brand-accent">View audit log →</Link>
      </Panel>
    </>
  );
}

"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { MetricCard, Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { BookingStatusBadge } from "../../booking/components/booking-explorer";
import { bookingStatuses } from "../../booking/model";
import { vendorCategories, type VendorCategory } from "../../vendor/model";
import { noReportFilters, type ReportFilters } from "../model";
import { useAdminPortal } from "../use-admin-portal";

const sources = [repositories.users, repositories.vendors, repositories.bookings];

export function AdminReports() {
  const portal = useAdminPortal();
  const [filters, setFilters] = useState(noReportFilters);
  const load = useCallback(() => portal.reports.getReport(filters), [portal, filters]);
  const { data: report, error } = useLiveData(load, sources);
  const update = (changes: Partial<ReportFilters>) => setFilters((current) => ({ ...current, ...changes }));

  return (
    <>
      <Panel title="Report filters">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Vendor category">
            <select value={filters.category} onChange={(event) => update({ category: event.target.value as VendorCategory | "All" })} className={inputClass}>
              <option value="All">All categories</option>
              {vendorCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </Field>
          <Field label="Event date from"><input type="date" value={filters.from} onChange={(event) => update({ from: event.target.value })} className={inputClass} /></Field>
          <Field label="Event date to"><input type="date" value={filters.to} onChange={(event) => update({ to: event.target.value })} className={inputClass} /></Field>
        </div>
        <Button variant="secondary" small className="mt-4" onClick={() => setFilters(noReportFilters)}>Clear filters</Button>
      </Panel>
      <Messages error={error} />
      {!report ? !error && <LoadingState /> : !error && (
        <>
          <section aria-label="Report totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Bookings" value={report.bookings} icon="▤" tone="#F1E5F8" />
            <MetricCard label="Booked Value" value={formatMoney(report.bookedValue)} icon="◉" tone="#FFF0DF" />
            <MetricCard label="Active Vendors" value={report.activeVendors} icon="☑" tone="#E5F0E5" />
            <MetricCard label="Inactive Vendors" value={report.inactiveVendors} icon="✦" tone="#FBE6ED" />
          </section>
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Bookings by status">
              <ul className="space-y-3">{bookingStatuses.map((status) => <li key={status} className="flex justify-between text-sm"><BookingStatusBadge status={status} /><b>{report.bookingsByStatus[status]}</b></li>)}</ul>
            </Panel>
            <Panel title="Top vendors by booked value">
              {report.topVendors.length === 0 ? <EmptyState>No confirmed or completed bookings in this report.</EmptyState> : (
                <ul className="space-y-3">{report.topVendors.map((vendor) => <li key={vendor.vendorId} className="flex justify-between gap-3 text-sm"><span><b>{vendor.name}</b><span className="block text-xs text-gray-600">{vendor.bookings} booking{vendor.bookings === 1 ? "" : "s"}</span></span><b>{formatMoney(vendor.value)}</b></li>)}</ul>
              )}
            </Panel>
          </div>
          <p className="text-xs text-gray-600">Demo data. Booked value adds the agreed prices of confirmed and completed bookings. WedEase does not take payments.</p>
        </>
      )}
    </>
  );
}

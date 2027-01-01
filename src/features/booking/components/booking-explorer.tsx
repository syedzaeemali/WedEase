"use client";

import { useState, type ReactNode } from "react";
import { EmptyState } from "@/components/ui/feedback";
import { SelectField } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { bookingStatuses, type Booking } from "@/domain/booking";
import { formatMoney } from "@/lib/money";
import type { BookingFile } from "@/services/booking/couple-booking-service";
import { BookingStatusBadge } from "./status-badge";

type Props<T extends BookingFile> = { files: T[]; counterpart: "vendorName" | "coupleName"; empty: string; children: (file: T) => ReactNode };

/** List on the left, chosen booking on the right. Each portal supplies its own actions. */
export function BookingExplorer<T extends BookingFile>({ files, counterpart, empty, children }: Props<T>) {
  const [status, setStatus] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const shown = files.filter((file) => status === "All" || file.booking.status === status);
  const selected = shown.find((file) => file.booking.id === selectedId) ?? shown[0];

  if (files.length === 0) return <EmptyState>{empty}</EmptyState>;
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <Panel title="Bookings">
        <SelectField label="Status" value={status} onChange={setStatus} options={["All", ...bookingStatuses]} />
        <ul className="mt-4 space-y-2">
          {shown.map(({ booking }) => (
            <li key={booking.id}>
              <button aria-pressed={selected?.booking.id === booking.id} onClick={() => setSelectedId(booking.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-sm ${selected?.booking.id === booking.id ? "border-brand-accent bg-brand-soft" : "border-line bg-white"}`}>
                <span className="min-w-0"><b>{booking[counterpart]}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span>
                <BookingStatusBadge status={booking.status} />
              </button>
            </li>
          ))}
          {shown.length === 0 && <li><EmptyState>No booking has this status.</EmptyState></li>}
        </ul>
      </Panel>
      {selected && <div key={selected.booking.id} className="min-w-0 space-y-6">{children(selected)}</div>}
    </div>
  );
}

export function BookingFacts({ booking, children }: { booking: Booking; children?: ReactNode }) {
  const agreed = !["requested", "quoted", "declined"].includes(booking.status);
  return (
    <>
      <dl className="grid gap-4 text-sm sm:grid-cols-2 [&_dd]:mt-1 [&_dd]:break-words [&_dd]:font-medium [&_dt]:text-xs [&_dt]:text-gray-600">
        <div><dt>Service</dt><dd>{booking.serviceName}{booking.packageName && ` · ${booking.packageName}`}</dd></div>
        <div><dt>Date</dt><dd>{booking.eventDate}</dd></div>
        <div><dt>Quantity</dt><dd>{booking.quantity}{booking.followsGuests && " (follows confirmed guests)"}</dd></div>
        <div><dt>{agreed ? "Agreed price" : "Estimate"}</dt><dd>{formatMoney(booking.totalPrice)}</dd></div>
        {booking.bundleName && <div><dt>Bundle</dt><dd>{booking.bundleName} ({booking.discountPercent}% off)</dd></div>}
        {booking.notes && <div className="sm:col-span-2"><dt>Notes</dt><dd>{booking.notes}</dd></div>}
        {booking.statusReason && <div className="sm:col-span-2"><dt>Reason</dt><dd>{booking.statusReason}</dd></div>}
      </dl>
      {children}
    </>
  );
}

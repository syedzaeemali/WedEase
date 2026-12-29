"use client";

import { useState, type ReactNode } from "react";
import { Badge, EmptyState } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { formatMoney } from "@/lib/money";
import { bookingStatuses, countByStatus, type Booking, type BookingStatus } from "../model";

const statusTone = { pending: "warning", confirmed: "good", rejected: "bad", completed: "info", cancelled: "neutral" } as const;

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return <Badge tone={statusTone[status]}>{status}</Badge>;
}

type BookingExplorerProps = {
  bookings: Booking[];
  /** Whose name to show: the couple's portal shows vendors and the vendor's portal shows couples. */
  counterpart: "vendorName" | "coupleName";
  emptyMessage: string;
  nextStep?: (booking: Booking) => string;
  renderActions: (booking: Booking) => ReactNode;
};

/** List, filters and details shared by both portals. Each portal supplies its own actions. */
export function BookingExplorer({ bookings, counterpart, emptyMessage, nextStep, renderActions }: BookingExplorerProps) {
  const [status, setStatus] = useState<BookingStatus | "all">("all");
  const [eventDate, setEventDate] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const counts = countByStatus(bookings);
  const visible = bookings.filter((booking) =>
    (status === "all" || booking.status === status) && (!eventDate || booking.eventDate === eventDate));
  const selected = bookings.find((booking) => booking.id === selectedId);

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Panel title="Bookings">
        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <Field label="Status">
            <select value={status} onChange={(event) => setStatus(event.target.value as BookingStatus | "all")} className={inputClass}>
              <option value="all">All ({bookings.length})</option>
              {bookingStatuses.map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)} ({counts[item]})</option>)}
            </select>
          </Field>
          <Field label="Event date">
            <input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} className={inputClass} />
          </Field>
        </div>
        {bookings.length === 0 ? <EmptyState>{emptyMessage}</EmptyState> : visible.length === 0 ? <EmptyState>No bookings match these filters.</EmptyState> : (
          <ul className="space-y-3">
            {visible.map((booking) => (
              <li key={booking.id}>
                <button aria-pressed={booking.id === selectedId} onClick={() => setSelectedId(booking.id)}
                  className={`w-full rounded-xl border p-4 text-left ${booking.id === selectedId ? "border-brand-accent bg-brand-soft" : "border-line hover:bg-surface"}`}>
                  <span className="flex items-start justify-between gap-3">
                    <b className="min-w-0 break-words text-brand">{booking[counterpart]}</b>
                    <BookingStatusBadge status={booking.status} />
                  </span>
                  <span className="mt-1 block text-sm">{booking.serviceName}{booking.packageName ? ` · ${booking.packageName}` : ""}</span>
                  <span className="mt-1 flex justify-between gap-3 text-xs text-gray-600"><span>{booking.eventDate}</span><span>{formatMoney(booking.totalPrice)}</span></span>
                  <span className="mt-1 block break-all text-xs text-gray-600">ID: {booking.id}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Booking details">
        {!selected ? <EmptyState>Select a booking to see its details.</EmptyState> : (
          <div className="space-y-5">
            <BookingStatusBadge status={selected.status} />
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm [&_dd]:break-words [&_dt]:text-gray-600">
              <dt>Booking ID</dt><dd>{selected.id}</dd>
              <dt>Couple</dt><dd>{selected.coupleName}</dd>
              <dt>Vendor</dt><dd>{selected.vendorName}</dd>
              <dt>Service</dt><dd>{selected.serviceName}</dd>
              <dt>Package</dt><dd>{selected.packageName ?? "No package"}</dd>
              <dt>Event date</dt><dd>{selected.eventDate}</dd>
              <dt>Quantity</dt><dd>{selected.quantity}</dd>
              <dt>Agreed price</dt><dd className="font-bold">{formatMoney(selected.totalPrice)}</dd>
              <dt>Requested</dt><dd>{new Date(selected.createdAt).toLocaleString("en-PK")}</dd>
              <dt>Last updated</dt><dd>{new Date(selected.updatedAt).toLocaleString("en-PK")}</dd>
              {selected.cancelledBy && <><dt>Cancelled by</dt><dd className="capitalize">{selected.cancelledBy}</dd></>}
              {selected.statusReason && <><dt>Reason</dt><dd>{selected.statusReason}</dd></>}
            </dl>
            {nextStep && <p className="rounded-xl bg-surface p-3 text-sm">{nextStep(selected)}</p>}
            {renderActions(selected)}
          </div>
        )}
      </Panel>
    </div>
  );
}

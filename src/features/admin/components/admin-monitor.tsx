"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Loaded } from "@/components/ui/feedback";
import { SelectField, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { bookingStatuses } from "@/domain/booking";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { BookingStatusBadge } from "../../booking/components/status-badge";
import { useAdmin } from "../admin-context";

const blank = { query: "", status: "All", category: "All", from: "", to: "" };
const tableClass = "w-full min-w-[40rem] text-left text-sm [&_td]:p-3 [&_th]:p-3 [&_tbody_tr]:border-t [&_tbody_tr]:border-line";

/** Weddings and bookings with one set of filters. */
export function AdminMonitor() {
  const { reports } = useAdmin();
  const load = useCallback(async () => {
    const [weddings, bookings] = await Promise.all([reports.listWeddings(), reports.listBookings()]);
    return { weddings, bookings };
  }, [reports]);
  const state = useLiveData(load);
  const { values, set, setValues } = useForm(blank);
  const query = values.query.trim().toLowerCase();
  const inDates = (date: string) => (!values.from || date >= values.from) && (!values.to || (date !== "" && date <= values.to));

  return (
    <Loaded state={state}>{({ weddings, bookings }) => {
      const shownWeddings = weddings.filter((wedding) => `${wedding.coupleNames} ${wedding.city} ${wedding.plannerName ?? ""}`.toLowerCase().includes(query) && inDates(wedding.date));
      const shownBookings = bookings.filter((booking) => `${booking.coupleName} ${booking.vendorName} ${booking.serviceName}`.toLowerCase().includes(query) &&
        (values.status === "All" || booking.status === values.status) && (values.category === "All" || booking.category === values.category) && inDates(booking.eventDate));
      return (
        <>
          <Panel title="Filters">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <TextField label="Search" type="search" placeholder="Couple, vendor or city" value={values.query} onChange={set("query")} />
              <SelectField label="Booking status" value={values.status} onChange={set("status")} options={["All", ...bookingStatuses]} />
              <SelectField label="Booking category" value={values.category} onChange={set("category")} options={["All", ...new Set(bookings.map((booking) => booking.category))]} />
              <TextField label="From" type="date" value={values.from} onChange={set("from")} /><TextField label="To" type="date" value={values.to} onChange={set("to")} />
              <div className="self-end"><Button variant="secondary" onClick={() => setValues(blank)}>Clear</Button></div>
            </div>
          </Panel>
          <Panel title={`Weddings (${shownWeddings.length})`}>{shownWeddings.length === 0 ? <EmptyState>No wedding matches.</EmptyState> : <div className="overflow-x-auto"><table className={tableClass}><thead><tr>{["Couple", "Date", "City", "Planner", "Events", "Bookings"].map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>{shownWeddings.map((wedding) => <tr key={wedding.id}><td>{wedding.coupleNames}</td><td>{wedding.date || "Not set"}</td><td>{wedding.city || "Not set"}</td><td>{wedding.plannerName ?? "None"}</td><td>{wedding.events}</td><td>{wedding.bookings}</td></tr>)}</tbody></table></div>}</Panel>
          <Panel title={`Bookings (${shownBookings.length})`}>{shownBookings.length === 0 ? <EmptyState>No booking matches.</EmptyState> : <div className="overflow-x-auto"><table className={tableClass}><thead><tr>{["Couple", "Vendor", "Service", "Event date", "Price", "Status"].map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
            <tbody>{shownBookings.map((booking) => <tr key={booking.id}><td>{booking.coupleName}</td><td>{booking.vendorName}</td><td>{booking.serviceName}</td><td>{booking.eventDate}</td><td>{formatMoney(booking.totalPrice)}</td><td><BookingStatusBadge status={booking.status} /></td></tr>)}</tbody></table></div>}</Panel>
        </>
      );
    }}</Loaded>
  );
}

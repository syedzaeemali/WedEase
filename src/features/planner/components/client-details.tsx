"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { localToday } from "@/lib/dates";
import { BookingStatusBadge } from "../../booking/components/booking-explorer";
import type { ClientDetails } from "../model";
import { usePlannerData } from "../use-planner-portal";
import { DueBadge, EventStatusBadge } from "./planner-badges";

const bookingSources = [repositories.bookings];

export function ClientDetailsView({ clientId }: { clientId: string }) {
  const router = useRouter();
  const { portal, data, error } = usePlannerData();
  // The service refuses a client that belongs to another planner.
  const loadBookings = useCallback(() => portal.clients.listBookings(clientId), [portal, clientId]);
  const { data: bookings, error: bookingError } = useLiveData(loadBookings, bookingSources);
  const action = useAction();

  const backLink = <Link href="/planner/clients" className="text-sm font-bold text-brand-accent">← All clients</Link>;
  if (error ?? bookingError) return <>{backLink}<Messages error={error ?? bookingError} /></>;
  if (!data || !bookings) return <LoadingState />;
  const client = data.clients.find((item) => item.id === clientId);
  if (!client) return <>{backLink}<Messages error="That client no longer exists." /></>;
  const events = data.events.filter((event) => event.clientId === clientId);
  const tasks = data.tasks.filter((task) => task.clientId === clientId);

  async function remove(name: string) {
    if (!window.confirm(`Remove ${name} from your clients? Their couple account is not deleted.`)) return;
    if (await action.run(() => portal.clients.delete(clientId), "Client removed.")) router.replace("/planner/clients");
  }

  return (
    <>
      {backLink}
      <Messages error={action.error} notice={action.notice} />
      <Panel title={client.name}>
        <p className="mb-4 text-sm text-gray-600">{client.email}</p>
        <ContactForm key={`${client.phone}|${client.notes}`} client={client} isBusy={action.isBusy}
          onSave={(input) => void action.run(() => portal.clients.update(clientId, input), "Client saved.")} />
        <Button variant="danger" className="mt-4" disabled={action.isBusy} onClick={() => void remove(client.name)}>Remove client</Button>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Events">
          {events.length === 0 ? <EmptyState>No events yet.</EmptyState> : (
            <ul className="space-y-3">{events.map((event) => (
              <li key={event.id} className="flex items-center justify-between gap-3 text-sm"><span><b>{event.name}</b><span className="block text-xs text-gray-600">{event.date} · {event.venue}, {event.city}</span></span><EventStatusBadge status={event.status} /></li>
            ))}</ul>
          )}
        </Panel>
        <Panel title="Tasks">
          {tasks.length === 0 ? <EmptyState>No tasks yet.</EmptyState> : (
            <ul className="space-y-3">{tasks.map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-3 text-sm"><b>{task.title}</b><DueBadge task={task} today={localToday()} /></li>
            ))}</ul>
          )}
        </Panel>
      </div>
      <Panel title="Vendor bookings (read only)">
        {bookings.length === 0 ? <EmptyState>This couple has not requested any vendors.</EmptyState> : (
          <ul className="space-y-3">{bookings.map((booking) => (
            <li key={booking.id} className="flex items-center justify-between gap-3 text-sm"><span><b>{booking.vendorName}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span><BookingStatusBadge status={booking.status} /></li>
          ))}</ul>
        )}
      </Panel>
    </>
  );
}

type ContactFormProps = { client: ClientDetails; isBusy: boolean; onSave: (input: { phone: string; notes: string }) => void };

function ContactForm({ client, isBusy, onSave }: ContactFormProps) {
  const [phone, setPhone] = useState(client.phone);
  const [notes, setNotes] = useState(client.notes);
  return (
    <form onSubmit={(event: FormEvent) => { event.preventDefault(); onSave({ phone, notes }); }} className="grid gap-4 sm:grid-cols-2">
      <Field label="Phone"><input required type="tel" maxLength={20} value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} /></Field>
      <Field label="Notes"><textarea rows={3} maxLength={600} value={notes} onChange={(event) => setNotes(event.target.value)} className={inputClass} /></Field>
      <div><Button type="submit" disabled={isBusy}>Save client</Button></div>
    </form>
  );
}

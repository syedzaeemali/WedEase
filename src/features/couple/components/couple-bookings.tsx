"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { localToday } from "@/lib/dates";
import { canTransition } from "@/services/booking/booking-lifecycle";
import { BookingExplorer } from "../../booking/components/booking-explorer";
import type { Booking, BookingStatus } from "../../booking/model";
import { useCoupleMarketplace } from "../use-couple-marketplace";

const sources = [repositories.bookings];
const nextSteps: Record<BookingStatus, string> = {
  pending: "Waiting for the vendor to accept or reject your request.",
  confirmed: "The vendor accepted. This date is reserved for you.",
  rejected: "The vendor could not take this booking. You can request another date or vendor.",
  completed: "The vendor marked this service as completed.",
  cancelled: "This booking is cancelled. You can send a new request if you still need the service.",
};

export function CoupleBookings() {
  const { bookings: service } = useCoupleMarketplace();
  const load = useCallback(() => service.list(), [service]);
  const { data: bookings, error } = useLiveData(load, sources);
  const action = useAction();

  if (error) return <Messages error={error} />;
  if (!bookings) return <LoadingState />;
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <BookingExplorer bookings={bookings} counterpart="vendorName" emptyMessage="No bookings yet. Open Vendors to send your first request."
        nextStep={(booking) => nextSteps[booking.status]}
        renderActions={(booking) => (
          <CancelBooking key={booking.id} booking={booking} isBusy={action.isBusy}
            onCancel={(reason) => void action.run(() => service.cancel(booking.id, reason), "Booking cancelled.")} />
        )} />
    </>
  );
}

function CancelBooking({ booking, isBusy, onCancel }: { booking: Booking; isBusy: boolean; onCancel: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  if (!canTransition(booking, "cancel", "couple", localToday())) return null;

  function confirmCancel() {
    if (window.confirm(`Cancel your booking with ${booking.vendorName}? This cannot be undone.`)) onCancel(reason);
  }

  return (
    <div className="space-y-3 border-t border-line pt-4">
      <Field label="Reason (optional)"><textarea rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass} /></Field>
      <Button variant="danger" disabled={isBusy} onClick={confirmCancel}>Cancel booking</Button>
    </div>
  );
}

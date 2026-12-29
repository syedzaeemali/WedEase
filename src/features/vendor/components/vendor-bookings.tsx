"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { localToday } from "@/lib/dates";
import { canTransition, type BookingAction } from "@/services/booking/booking-lifecycle";
import { BookingExplorer } from "../../booking/components/booking-explorer";
import type { Booking } from "../../booking/model";
import { useVendorPortal } from "../use-vendor-portal";

const sources = [repositories.bookings];
const successMessage: Record<BookingAction, string> = {
  accept: "Booking accepted. The couple can now see it as confirmed.",
  reject: "Booking rejected. The couple can see your reason.",
  complete: "Booking marked as completed.",
  cancel: "Booking cancelled. The couple can see your reason.",
};

export function VendorBookings() {
  const portal = useVendorPortal();
  const load = useCallback(() => portal.bookings.list(), [portal]);
  const { data: bookings, error } = useLiveData(load, sources);
  const action = useAction();

  if (error) return <Messages error={error} />;
  if (!bookings) return <LoadingState />;
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <BookingExplorer bookings={bookings} counterpart="coupleName" emptyMessage="No booking requests yet."
        renderActions={(booking) => (
          <BookingActions key={`${booking.id}-${booking.status}`} booking={booking} isBusy={action.isBusy}
            onChange={(name, reason) => void action.run(() => portal.bookings.changeStatus(booking.id, name, reason), successMessage[name])} />
        )} />
    </>
  );
}

type BookingActionsProps = { booking: Booking; isBusy: boolean; onChange: (action: BookingAction, reason: string) => void };

function BookingActions({ booking, isBusy, onChange }: BookingActionsProps) {
  const [reason, setReason] = useState("");
  const today = localToday();
  const can = (action: BookingAction) => canTransition(booking, action, "vendor", today);
  if (!can("reject") && !can("cancel")) return <p className="text-sm text-gray-600">This booking is closed and kept in your history.</p>;

  return (
    <div className="space-y-4 border-t border-line pt-4">
      {can("accept") && <Button disabled={isBusy} onClick={() => onChange("accept", "")}>Accept</Button>}
      {can("complete") && <Button disabled={isBusy} onClick={() => onChange("complete", "")}>Mark completed</Button>}
      {booking.status === "confirmed" && !can("complete") && <p className="text-sm text-gray-600">You can mark this completed from {booking.eventDate}.</p>}
      <Field label={can("reject") ? "Reason for rejecting" : "Reason for cancelling"}>
        <textarea rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass} />
      </Field>
      <Button variant="danger" disabled={isBusy || !reason.trim()} onClick={() => onChange(can("reject") ? "reject" : "cancel", reason)}>
        {can("reject") ? "Reject" : "Cancel booking"}
      </Button>
    </div>
  );
}

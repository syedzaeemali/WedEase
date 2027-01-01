"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Loaded, Messages } from "@/components/ui/feedback";
import { TextArea, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import type { Booking, QuotationInput } from "@/domain/booking";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import { canDo } from "@/services/booking/booking-state";
import type { VendorBookingFile } from "@/services/booking/vendor-booking-service";
import { BookingExplorer, BookingFacts } from "../../booking/components/booking-explorer";
import { MessageThread } from "../../booking/components/message-thread";
import { PaymentPlan, PriceLines } from "../../booking/components/money-tables";
import { useVendor } from "../vendor-context";

type Run = ReturnType<typeof useAction>["run"];

export function VendorBookings() {
  const services = useVendor();
  const today = useToday();
  const load = useCallback(() => services.bookings.list(), [services]);
  const state = useLiveData(load);
  const { error, notice, run, isBusy } = useAction();
  return (
    <>
      <Messages error={error} notice={notice} />
      <Loaded state={state}>{(files) => (
        <BookingExplorer files={files} counterpart="coupleName" empty="No requests yet. Couples find you under Vendors.">{(file) => {
          const { booking, quotation } = file;
          return (
            <>
              <Panel title={booking.coupleName}>
                <BookingFacts booking={booking}>{file.event && <EventInfo event={file.event} />}</BookingFacts>
                <div className="mt-5 flex flex-wrap gap-3">
                  {canDo(booking, "confirm", "vendor", today) && <Button disabled={isBusy} onClick={() => void run(() => services.bookings.confirm(booking.id), "Booking confirmed.")}>Confirm booking</Button>}
                  {canDo(booking, "complete", "vendor", today) && <Button disabled={isBusy} onClick={() => void run(() => services.bookings.complete(booking.id), "Booking completed.")}>Mark as completed</Button>}
                </div>
              </Panel>
              {quotation && <Panel title={`Quotation (${quotation.status})`}><PriceLines lines={quotation.lines} total={quotation.total} />{quotation.counterAmount !== null && <p className="mt-3 text-sm">The couple offered <b>{formatMoney(quotation.counterAmount)}</b>. {quotation.counterNote}</p>}<p className="mt-3 text-xs text-gray-600">Valid until {quotation.validUntil}</p></Panel>}
              {canDo(booking, "quote", "vendor", today) && <QuotationStart booking={booking} run={run} isBusy={isBusy} />}
              {file.instalments.length > 0 && <Panel title="Payment schedule"><PaymentPlan instalments={file.instalments} paid={file.paid} /></Panel>}
              <MessageThread service={services.messages} bookingId={booking.id} />
              <ClosePanel booking={booking} run={run} isBusy={isBusy} />
            </>
          );
        }}</BookingExplorer>
      )}</Loaded>
    </>
  );
}

function EventInfo({ event }: { event: NonNullable<VendorBookingFile["event"]> }) {
  return <p className="mt-4 rounded-xl bg-surface p-3 text-sm"><b>{event.name}</b>, {event.startTime} to {event.endTime}, {event.venue}, {event.city}. Up to {event.guestCapacity} guests.</p>;
}

function QuotationStart({ booking, run, isBusy }: { booking: Booking; run: Run; isBusy: boolean }) {
  const { bookings } = useVendor();
  const load = useCallback(() => bookings.suggestQuotation(booking.id), [bookings, booking.id]);
  const state = useLiveData(load);
  return <Panel title="Send a quotation"><Loaded state={state}>{(start) => <QuotationForm booking={booking} start={start} run={run} isBusy={isBusy} />}</Loaded></Panel>;
}

function QuotationForm({ booking, start, run, isBusy }: { booking: Booking; start: QuotationInput; run: Run; isBusy: boolean }) {
  const { bookings } = useVendor();
  const { values, set, onSubmit } = useForm({ base: String(start.baseAmount), discount: String(start.discountPercent), validDays: String(start.validDays), note: "", extras: [] as { label: string; amount: string }[] });
  const { base, discount, validDays, note, extras } = values;
  const makeInput = useCallback((): QuotationInput => ({
    baseAmount: Number(base), discountPercent: Number(discount), validDays: Number(validDays), note, extras: extras.map((line) => ({ label: line.label, amount: Number(line.amount) })),
  }), [base, discount, validDays, note, extras]);
  const load = useCallback(() => bookings.previewQuotation(booking.id, makeInput()), [bookings, booking.id, makeInput]);
  const preview = useLiveData(load);
  const setExtra = (index: number, changes: Partial<(typeof extras)[number]>) => set("extras")(extras.map((line, position) => position === index ? { ...line, ...changes } : line));

  return (
    <form className="space-y-4" onSubmit={onSubmit(() => run(() => bookings.sendQuotation(booking.id, makeInput()), "Quotation sent."))}>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Base price (Rs.)" type="number" min={1} required value={base} onChange={set("base")} />
        <TextField label="Discount (%)" type="number" min={0} max={90} required value={discount} onChange={set("discount")} />
        <TextField label="Valid for (days)" type="number" min={1} max={60} required value={validDays} onChange={set("validDays")} />
      </div>
      {extras.map((line, index) => (
        <div key={index} className="flex flex-wrap items-end gap-3">
          <TextField label="Extra item" required maxLength={80} value={line.label} onChange={(label) => setExtra(index, { label })} />
          <TextField label="Price (Rs.)" type="number" min={1} required value={line.amount} onChange={(amount) => setExtra(index, { amount })} />
          <Button small variant="secondary" onClick={() => set("extras")(extras.filter((_, position) => position !== index))}>Remove</Button>
        </div>
      ))}
      <Button small variant="secondary" onClick={() => set("extras")([...extras, { label: "", amount: "" }])}>Add an extra item</Button>
      <TextArea label="Note (optional)" rows={2} maxLength={400} value={note} onChange={set("note")} />
      {preview.error ? <p className="text-sm text-gray-600">{preview.error}</p> : preview.data && <PriceLines lines={preview.data.lines} total={preview.data.total} />}
      <p className="text-xs text-gray-600">Peak surcharge and tax come from your own price rules.</p>
      <Button type="submit" disabled={isBusy || Boolean(preview.error)}>Send quotation</Button>
    </form>
  );
}

function ClosePanel({ booking, run, isBusy }: { booking: Booking; run: Run; isBusy: boolean }) {
  const { bookings } = useVendor();
  const today = useToday();
  const [reason, setReason] = useState("");
  const canDecline = canDo(booking, "decline", "vendor", today);
  if (!canDecline && !canDo(booking, "cancel", "vendor", today)) return null;
  const close = () => void run(() => canDecline ? bookings.decline(booking.id, reason) : bookings.cancel(booking.id, reason), canDecline ? "Request declined." : "Booking cancelled. The couple gets a full refund.");
  return (
    <Panel title={canDecline ? "Decline request" : "Cancel booking"}>
      {!canDecline && <p className="mb-3 text-sm">If you cancel, the couple gets back everything they paid.</p>}
      <TextArea label="Reason for the couple" rows={2} maxLength={300} value={reason} onChange={setReason} />
      <ConfirmButton className="mt-3" disabled={isBusy || !reason.trim()} question={canDecline ? "Decline this request?" : "Cancel this booking and refund the couple in full?"} onConfirm={close}>{canDecline ? "Decline request" : "Cancel booking"}</ConfirmButton>
    </Panel>
  );
}

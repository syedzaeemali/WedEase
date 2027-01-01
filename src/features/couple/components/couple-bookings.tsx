"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, buttonClass, ConfirmButton } from "@/components/ui/button";
import { Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextArea, TextField } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import type { BookingStatus } from "@/domain/booking";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import { canDo } from "@/services/booking/booking-state";
import type { BookingFile } from "@/services/booking/couple-booking-service";
import { BookingExplorer, BookingFacts } from "../../booking/components/booking-explorer";
import { MessageThread } from "../../booking/components/message-thread";
import { PaymentPlan, PriceLines } from "../../booking/components/money-tables";
import { useCouple } from "../couple-context";

const nextSteps: Record<BookingStatus, string> = {
  requested: "The vendor is preparing a quotation.",
  quoted: "Read the quotation, then accept it, offer another price or reject it.",
  accepted: "Pay the deposit so the vendor can confirm.",
  "deposit paid": "The vendor will confirm your booking.",
  confirmed: "You are booked. Pay the remaining instalments on time.",
  completed: "This service is finished. You can review the vendor.",
  declined: "This request did not go ahead. You can ask another vendor.",
  cancelled: "This booking is cancelled.",
};
type Run = ReturnType<typeof useAction>["run"];
type PartProps = { file: BookingFile; run: Run; isBusy: boolean };

export function CoupleBookings() {
  const { services } = useCouple();
  const load = useCallback(async () => {
    const [files, reviewed] = await Promise.all([services.bookings.list(), services.reviews.listReviewedBookings()]);
    return { files, reviewed };
  }, [services]);
  const state = useLiveData(load);
  const { error, notice, run, isBusy } = useAction();

  return (
    <>
      <Messages error={error} notice={notice} />
      <Loaded state={state}>{({ files, reviewed }) => (
        <BookingExplorer files={files} counterpart="vendorName" empty="No bookings yet. Open Vendors to send your first request.">{(file) => (
          <>
            <Panel title={file.booking.vendorName}>
              <p className="mb-4 rounded-xl bg-surface p-3 text-sm">{nextSteps[file.booking.status]}</p>
              <BookingFacts booking={file.booking} />
              {file.booking.status === "requested" && !file.booking.packageId && file.booking.quantity > 1 && <QuantityForm file={file} run={run} isBusy={isBusy} />}
            </Panel>
            {file.quotation && <QuotationPanel file={file} run={run} isBusy={isBusy} />}
            {file.instalments.length > 0 && (
              <Panel title="Payments">
                <PaymentPlan instalments={file.instalments} paid={file.paid} action={(instalment) => (instalment.status === "scheduled" || instalment.status === "overdue") && (
                  <ConfirmButton variant="primary" small disabled={isBusy} question={`Pay ${formatMoney(instalment.amount)}? This is a simulation. No real money moves.`} onConfirm={() => void run(() => services.bookings.pay(instalment.id), "Payment recorded.")}>Pay</ConfirmButton>
                )} />
              </Panel>
            )}
            {file.booking.status === "completed" && !reviewed.includes(file.booking.id) && <ReviewForm file={file} run={run} isBusy={isBusy} />}
            <MessageThread service={services.messages} bookingId={file.booking.id} />
            <CancelPanel file={file} run={run} isBusy={isBusy} />
            <Link href={`/couple/complaints?booking=${encodeURIComponent(file.booking.id)}`} className={buttonClass("secondary", true)}>Report a problem</Link>
          </>
        )}</BookingExplorer>
      )}</Loaded>
    </>
  );
}

function QuantityForm({ file: { booking }, run, isBusy }: PartProps) {
  const { services } = useCouple();
  const [quantity, setQuantity] = useState(String(booking.quantity));
  return (
    <form className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4" onSubmit={(event) => { event.preventDefault(); void run(() => services.bookings.updateQuantity(booking.id, Number(quantity)), "Quantity updated."); }}>
      <TextField label="Change quantity" type="number" min={1} required value={quantity} onChange={setQuantity} />
      <Button type="submit" small variant="secondary" disabled={isBusy}>Update</Button>
    </form>
  );
}

function QuotationPanel({ file: { booking, quotation }, run, isBusy }: PartProps) {
  const { services } = useCouple();
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  if (!quotation) return null;
  const isOpen = booking.status === "quoted" && quotation.status === "sent";
  return (
    <Panel title={`Quotation (${quotation.status})`}>
      <PriceLines lines={quotation.lines} total={quotation.total} />
      {quotation.note && <p className="mt-3 text-sm">{quotation.note}</p>}
      {quotation.counterAmount !== null && <p className="mt-3 text-sm">You offered <b>{formatMoney(quotation.counterAmount)}</b>. {quotation.counterNote}</p>}
      {isOpen && (
        <div className="mt-4 space-y-4">
          <p className="text-sm">Valid until <b>{quotation.validUntil}</b></p>
          <div className="flex flex-wrap gap-3">
            <Button disabled={isBusy} onClick={() => void run(() => services.bookings.acceptQuotation(booking.id), "Accepted. Your payment plan is ready below.")}>Accept quotation</Button>
            <ConfirmButton disabled={isBusy} question="Reject this quotation? The request will be closed." onConfirm={() => void run(() => services.bookings.rejectQuotation(booking.id, note), "Quotation rejected.")}>Reject</ConfirmButton>
          </div>
          <form className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void run(() => services.bookings.counterOffer(booking.id, Number(amount), note), "Your offer was sent to the vendor."); }}>
            <TextField label="Offer another price (Rs.)" type="number" min={1} required value={amount} onChange={setAmount} />
            <TextField label="Message (optional)" maxLength={300} value={note} onChange={setNote} />
            <div><Button type="submit" variant="secondary" disabled={isBusy}>Send offer</Button></div>
          </form>
        </div>
      )}
    </Panel>
  );
}

function ReviewForm({ file: { booking }, run, isBusy }: PartProps) {
  const { services } = useCouple();
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  return (
    <Panel title={`Review ${booking.vendorName}`}>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void run(() => services.reviews.add(booking.id, Number(rating), comment), "Thank you. Your review is published."); }}>
        <SelectField label="Rating" value={rating} onChange={setRating} options={["5", "4", "3", "2", "1"]} />
        <TextArea label="Comment (optional)" maxLength={600} value={comment} onChange={setComment} />
        <Button type="submit" disabled={isBusy}>Publish review</Button>
      </form>
    </Panel>
  );
}

function CancelPanel({ file: { booking }, run, isBusy }: PartProps) {
  const { services } = useCouple();
  const today = useToday();
  const [reason, setReason] = useState("");
  const load = useCallback(() => services.bookings.previewRefund(booking.id), [services, booking.id]);
  const { data: refund } = useLiveData(load);
  if (!canDo(booking, "cancel", "couple", today)) return null;
  const result = refund && refund.paid > 0 ? `You get back ${formatMoney(refund.amount)} (${refund.percent}% of ${formatMoney(refund.paid)}).` : "You have not paid anything yet.";
  return (
    <Panel title="Cancel booking">
      <p className="mb-3 text-sm">{result}</p>
      <TextArea label="Reason (optional)" rows={2} maxLength={300} value={reason} onChange={setReason} />
      <ConfirmButton className="mt-3" disabled={isBusy || !refund} question={`Cancel ${booking.vendorName}? ${result}`} onConfirm={() => void run(() => services.bookings.cancel(booking.id, reason), "Booking cancelled.")}>Cancel booking</ConfirmButton>
    </Panel>
  );
}

import type { Booking, BookingParty, BookingStatus } from "../../features/booking/model.ts";
import { limitedText, ValidationError } from "../../lib/validation.ts";

export type BookingAction = "accept" | "reject" | "complete" | "cancel";

type TransitionRule = {
  from: readonly BookingStatus[];
  to: BookingStatus;
  parties: readonly BookingParty[];
};

/** The only place that says which status changes exist and who may make them. */
const rules: Record<BookingAction, TransitionRule> = {
  accept: { from: ["pending"], to: "confirmed", parties: ["vendor"] },
  reject: { from: ["pending"], to: "rejected", parties: ["vendor"] },
  complete: { from: ["confirmed"], to: "completed", parties: ["vendor"] },
  cancel: { from: ["pending", "confirmed"], to: "cancelled", parties: ["couple", "vendor"] },
};

type TransitionContext = { party: BookingParty; reason?: string; today: string; now: string };

export function canTransition(booking: Booking, action: BookingAction, party: BookingParty, today: string): boolean {
  const rule = rules[action];
  if (!rule.parties.includes(party) || !rule.from.includes(booking.status)) return false;
  if (action === "complete") return booking.eventDate <= today;
  // A vendor rejects a pending request; cancelling is for bookings already agreed.
  if (action === "cancel" && party === "vendor") return booking.status === "confirmed";
  return true;
}

export function transitionBooking(booking: Booking, action: BookingAction, context: TransitionContext): Booking {
  if (action === "complete" && booking.status === "confirmed" && booking.eventDate > context.today) {
    throw new ValidationError("A booking can be completed only on or after its event date.");
  }
  if (!canTransition(booking, action, context.party, context.today)) {
    throw new ValidationError(`A ${booking.status} booking cannot be changed with "${action}" by the ${context.party}.`);
  }
  const reason = limitedText(context.reason ?? "", "Reason", 300);
  if (context.party === "vendor" && (action === "reject" || action === "cancel") && !reason) {
    throw new ValidationError("Give the couple a reason.");
  }
  return {
    ...booking,
    status: rules[action].to,
    statusReason: reason || null,
    cancelledBy: action === "cancel" ? context.party : null,
    updatedAt: context.now,
  };
}

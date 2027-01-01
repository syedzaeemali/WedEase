import type { Booking, BookingParty, BookingStatus } from "../../domain/booking.ts";
import { ConflictError, ValidationError } from "../../lib/errors.ts";

export type BookingAction = "quote" | "accept" | "counter" | "decline" | "payDeposit" | "confirm" | "complete" | "cancel";
export type ActionContext = { party: BookingParty; today: string; reason?: string };

/**
 * State: each status is a class that knows what is allowed in it.
 * The base class refuses everything, so a new status is safe until it allows something.
 */
abstract class BookingState {
  abstract readonly status: BookingStatus;

  handle(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus {
    const next = this.next(booking, action, context);
    if (!next) {
      throw new ConflictError(`The ${context.party} cannot ${label[action]} a booking that is "${this.status}".`);
    }
    return next;
  }

  /** Returns the next status, or null when this state does not allow the action. */
  protected abstract next(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus | null;
}

const label: Record<BookingAction, string> = {
  quote: "send a quotation for", accept: "accept a quotation for", counter: "counter-offer on", decline: "decline",
  payDeposit: "pay the deposit for", confirm: "confirm", complete: "complete", cancel: "cancel",
};

function requireFuture(booking: Booking, today: string): void {
  if (booking.eventDate < today) throw new ConflictError("The event date has passed, so this booking can no longer change.");
}

/** A vendor always owes the couple a reason. */
function requireVendorReason({ party, reason }: ActionContext): void {
  if (party === "vendor" && !reason?.trim()) throw new ValidationError("Give the couple a reason.");
}

class RequestedState extends BookingState {
  readonly status = "requested" as const;
  protected next(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus | null {
    if (action === "quote" && context.party === "vendor") { requireFuture(booking, context.today); return "quoted"; }
    if (action === "decline" && context.party === "vendor") { requireVendorReason(context); return "declined"; }
    if (action === "cancel" && context.party === "couple") return "cancelled";
    return null;
  }
}

class QuotedState extends BookingState {
  readonly status = "quoted" as const;
  protected next(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus | null {
    if (action === "decline") { requireVendorReason(context); return "declined"; }
    if (context.party === "vendor") return null;
    if (action === "cancel") return "cancelled";
    if (action !== "accept" && action !== "counter") return null;
    requireFuture(booking, context.today);
    return action === "accept" ? "accepted" : "requested";
  }
}

/** Shared by the three agreed states: either side may cancel until the event date. */
abstract class AgreedState extends BookingState {
  protected next(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus | null {
    if (action !== "cancel") return this.advance(booking, action, context);
    requireFuture(booking, context.today);
    requireVendorReason(context);
    return "cancelled";
  }
  protected abstract advance(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus | null;
}

class AcceptedState extends AgreedState {
  readonly status = "accepted" as const;
  protected advance(booking: Booking, action: BookingAction, { party, today }: ActionContext): BookingStatus | null {
    if (action !== "payDeposit" || party !== "couple") return null;
    requireFuture(booking, today);
    return "deposit paid";
  }
}

class DepositPaidState extends AgreedState {
  readonly status = "deposit paid" as const;
  protected advance(booking: Booking, action: BookingAction, { party, today }: ActionContext): BookingStatus | null {
    if (action !== "confirm" || party !== "vendor") return null;
    requireFuture(booking, today);
    return "confirmed";
  }
}

class ConfirmedState extends AgreedState {
  readonly status = "confirmed" as const;
  protected advance(booking: Booking, action: BookingAction, { party, today }: ActionContext): BookingStatus | null {
    if (action !== "complete" || party !== "vendor") return null;
    if (booking.eventDate > today) throw new ConflictError("A booking can be completed only on or after its event date.");
    return "completed";
  }
}

class ClosedState extends BookingState {
  readonly status: BookingStatus;
  constructor(status: "completed" | "declined" | "cancelled") { super(); this.status = status; }
  protected next(): null { return null; }
}

const states = new Map<BookingStatus, BookingState>([
  new RequestedState(), new QuotedState(), new AcceptedState(), new DepositPaidState(), new ConfirmedState(),
  new ClosedState("completed"), new ClosedState("declined"), new ClosedState("cancelled"),
].map((state) => [state.status, state]));

export function nextStatus(booking: Booking, action: BookingAction, context: ActionContext): BookingStatus {
  return states.get(booking.status)!.handle(booking, action, context);
}

/** For buttons. The reason is filled in because the form asks for it later. */
export function canDo(booking: Booking, action: BookingAction, party: BookingParty, today: string): boolean {
  try {
    nextStatus(booking, action, { party, today, reason: "-" });
    return true;
  } catch {
    return false;
  }
}

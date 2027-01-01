import type { Booking, Instalment, Message, Quotation } from "../../domain/booking.ts";
import type { Complaint } from "../../domain/platform.ts";
import type { VendorProfile } from "../../domain/vendor.ts";
import type { Note, Task, Wedding } from "../../domain/wedding.ts";

/** Facts about something that already happened. */
export type DomainEvent =
  | { type: "booking.requested"; booking: Booking }
  | { type: "booking.changed"; booking: Booking; by: "couple" | "vendor" }
  | { type: "quotation.sent"; quotation: Quotation; booking: Booking }
  | { type: "quotation.countered"; quotation: Quotation; booking: Booking }
  | { type: "quotation.expired"; quotation: Quotation; booking: Booking }
  | { type: "payment.received"; booking: Booking; amount: number }
  | { type: "payment.refunded"; booking: Booking; amount: number }
  | { type: "payment.due"; booking: Booking; instalment: Instalment }
  | { type: "payment.overdue"; booking: Booking; instalment: Instalment }
  | { type: "message.sent"; booking: Booking; message: Message; from: "couple" | "vendor" }
  | { type: "guests.changed"; weddingId: string }
  | { type: "guests.tooMany"; booking: Booking; reason: string }
  | { type: "task.assigned"; task: Task; wedding: Wedding }
  | { type: "task.due"; task: Task; wedding: Wedding }
  | { type: "planner.requested"; wedding: Wedding; plannerName: string }
  | { type: "planner.answered"; wedding: Wedding; plannerId: string; accepted: boolean }
  | { type: "note.posted"; note: Note; wedding: Wedding }
  | { type: "vendor.registered"; vendor: VendorProfile }
  | { type: "vendor.rulesChanged"; vendor: VendorProfile }
  | { type: "vendor.statusChanged"; vendor: VendorProfile }
  | { type: "complaint.filed"; complaint: Complaint }
  | { type: "complaint.updated"; complaint: Complaint }
  | { type: "admin.acted"; actorName: string; action: string; targetName: string };

export type EventOf<T extends DomainEvent["type"]> = Extract<DomainEvent, { type: T }>;
type Handler = (event: DomainEvent) => Promise<void>;

/**
 * Observer: a service publishes what happened and does not know who reacts.
 * Handlers run one after another, so a test or a screen sees every effect once `publish` resolves.
 */
export class EventBus {
  private readonly handlers = new Map<DomainEvent["type"], Handler[]>();

  on<T extends DomainEvent["type"]>(type: T, handler: (event: EventOf<T>) => Promise<void>): void {
    this.handlers.set(type, [...(this.handlers.get(type) ?? []), handler as unknown as Handler]);
  }

  async publish(event: DomainEvent): Promise<void> {
    for (const handler of this.handlers.get(event.type) ?? []) await handler(event);
  }
}

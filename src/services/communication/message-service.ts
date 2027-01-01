import type { Identity } from "../../domain/auth.ts";
import type { Booking, Message } from "../../domain/booking.ts";
import { AccessDeniedError, NotFoundError } from "../../lib/errors.ts";
import { requiredText } from "../../lib/validation.ts";
import { timestamp } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

/** A conversation belongs to one booking, so only its couple and its vendor can read it. */
export class MessageService {
  private readonly identity: Identity;
  private readonly deps: Needs<"messages" | "bookings">;

  constructor(identity: Identity, deps: Needs<"messages" | "bookings">) {
    this.identity = identity;
    this.deps = deps;
  }

  async list(bookingId: string): Promise<Message[]> {
    await this.booking(bookingId);
    return (await this.deps.messages.list()).filter((message) => message.bookingId === bookingId).sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  }

  async send(bookingId: string, text: string): Promise<void> {
    const booking = await this.booking(bookingId);
    const message: Message = {
      id: `message-${this.deps.createId()}`, bookingId, senderId: this.identity.id, senderName: this.identity.name,
      text: requiredText(text, "Message", 600), createdAt: timestamp(this.deps.clock),
    };
    await this.deps.messages.save(message);
    await this.deps.bus.publish({ type: "message.sent", booking, message, from: this.identity.role === "vendor" ? "vendor" : "couple" });
  }

  private async booking(bookingId: string): Promise<Booking> {
    const booking = await this.deps.bookings.getById(bookingId);
    if (!booking) throw new NotFoundError("booking");
    const allowed = this.identity.role === "couple" ? booking.coupleId === this.identity.id : this.identity.role === "vendor" && booking.vendorId === this.identity.vendorId;
    if (!allowed) throw new AccessDeniedError();
    return booking;
  }
}

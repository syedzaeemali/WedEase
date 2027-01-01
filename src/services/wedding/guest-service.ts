import type { Identity } from "../../domain/auth.ts";
import { guestStatuses, mealPreferences, withTables, type Guest, type GuestInput } from "../../domain/wedding.ts";
import { AccessDeniedError, NotFoundError } from "../../lib/errors.ts";
import { oneOf, requiredText, ValidationError } from "../../lib/validation.ts";
import { requireRole, requireWedding } from "../auth/access-policy.ts";
import type { Needs } from "../system/runtime.ts";
import { assertGuestsFit } from "./event-service.ts";

/** Guests are edited by the couple only. A planner reads the counts. */
export class GuestService {
  private readonly couple: Identity;
  private readonly deps: Needs<"weddings" | "events" | "tables" | "guests">;

  constructor(couple: Identity, deps: Needs<"weddings" | "events" | "tables" | "guests">) {
    requireRole(couple, "couple");
    this.couple = couple;
    this.deps = deps;
  }

  async list(weddingId: string): Promise<Guest[]> {
    await requireWedding(this.deps.weddings, this.couple, weddingId);
    return (await this.deps.guests.list()).filter((guest) => guest.weddingId === weddingId);
  }

  async save(weddingId: string, input: GuestInput, guestId?: string): Promise<void> {
    const guests = await this.list(weddingId);
    if (guestId && !guests.some((guest) => guest.id === guestId)) throw new NotFoundError("guest");
    const guest: Guest = {
      id: guestId ?? `guest-${this.deps.createId()}`, weddingId,
      name: requiredText(input.name, "Guest name", 120),
      status: oneOf(input.status, guestStatuses, "RSVP status"),
      attendance: input.attendance.map(({ eventId, meal, tableNumber }) => ({ eventId, meal: oneOf(meal, mealPreferences, "meal preference"), tableNumber })),
    };
    if (new Set(guest.attendance.map((item) => item.eventId)).size !== guest.attendance.length) throw new ValidationError("A guest can attend each event once.");
    const tables = await this.deps.tables.list();
    const events = (await this.deps.events.list()).filter((event) => event.weddingId === weddingId).map((event) => withTables(event, tables));
    const everyone = [...guests.filter((other) => other.id !== guest.id), guest];
    for (const { eventId } of guest.attendance) {
      const event = events.find((item) => item.id === eventId);
      if (!event) throw new NotFoundError("event");
      assertGuestsFit(event, everyone);
    }
    await this.deps.guests.save(guest);
    await this.deps.bus.publish({ type: "guests.changed", weddingId });
  }

  async delete(guestId: string): Promise<void> {
    const guest = await this.deps.guests.getById(guestId);
    if (!guest) throw new NotFoundError("guest");
    const wedding = await this.deps.weddings.getById(guest.weddingId);
    if (wedding?.coupleId !== this.couple.id) throw new AccessDeniedError();
    await this.deps.guests.delete(guestId);
    await this.deps.bus.publish({ type: "guests.changed", weddingId: guest.weddingId });
  }
}

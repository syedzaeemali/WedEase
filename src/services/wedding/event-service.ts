import type { Identity } from "../../domain/auth.ts";
import { openStatuses } from "../../domain/booking.ts";
import { eventStatuses, withTables, type EventDetails, type EventStatus, type Guest, type WeddingEvent, type WeddingEventInput } from "../../domain/wedding.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { oneOf, requiredText, validDate, ValidationError, wholeNumber } from "../../lib/validation.ts";
import { requireWedding } from "../auth/access-policy.ts";
import { today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

/** Events of one wedding. The couple and their planner use the same service and the same records. */
export class EventService {
  private readonly identity: Identity;
  private readonly deps: Needs<"weddings" | "events" | "tables" | "guests" | "tasks" | "bookings">;

  constructor(identity: Identity, deps: Needs<"weddings" | "events" | "tables" | "guests" | "tasks" | "bookings">) {
    this.identity = identity;
    this.deps = deps;
  }

  async list(weddingId: string): Promise<EventDetails[]> {
    await requireWedding(this.deps.weddings, this.identity, weddingId);
    const tables = await this.deps.tables.list();
    return (await this.deps.events.list()).filter((event) => event.weddingId === weddingId).map((event) => withTables(event, tables)).sort((left, right) => left.date.localeCompare(right.date));
  }

  async save(weddingId: string, input: WeddingEventInput, eventId?: string): Promise<void> {
    await requireWedding(this.deps.weddings, this.identity, weddingId);
    const current = eventId ? await this.getOwn(eventId) : null;
    const { tableCount, seatsPerTable, ...details } = this.validate(input, current);
    const event: WeddingEvent = { ...details, id: current?.id ?? `event-${this.deps.createId()}`, weddingId, status: current?.status ?? "planning" };
    if ((await this.list(weddingId)).some((other) => other.id !== event.id && other.name.toLowerCase() === event.name.toLowerCase() && other.date === event.date)) {
      throw new ConflictError("This wedding already has that event on the same date.");
    }
    if (current && current.date !== event.date) await this.assertNoOpenBookings(current.id, "moved");
    if (current) assertGuestsFit({ ...event, tableCount, seatsPerTable }, (await this.deps.guests.list()).filter((guest) => guest.weddingId === weddingId));
    await this.deps.events.save(event);
    await this.saveTables(event, tableCount, seatsPerTable);
  }

  async setStatus(eventId: string, status: EventStatus): Promise<void> {
    const event = await this.getOwn(eventId);
    oneOf(status, eventStatuses, "event status");
    if (status === "completed" && event.date > today(this.deps.clock)) throw new ConflictError("An event can be completed only on or after its date.");
    if (status === "cancelled") await this.assertNoOpenBookings(event.id, "cancelled");
    await this.deps.events.save({ ...event, status });
  }

  /** Tasks stay as general tasks. */
  async delete(eventId: string): Promise<void> {
    const event = await this.getOwn(eventId);
    await this.assertNoOpenBookings(eventId, "deleted");
    for (const guest of (await this.deps.guests.list()).filter((item) => item.attendance.some((entry) => entry.eventId === eventId))) {
      await this.deps.guests.save({ ...guest, attendance: guest.attendance.filter((entry) => entry.eventId !== eventId) });
    }
    for (const task of (await this.deps.tasks.list()).filter((item) => item.eventId === eventId)) await this.deps.tasks.save({ ...task, eventId: null });
    for (const table of (await this.deps.tables.list()).filter((item) => item.eventId === eventId)) await this.deps.tables.delete(table.id);
    await this.deps.events.delete(event.id);
  }

  /** A vendor reserved this date, so the event cannot move or disappear while the booking is open. */
  private async assertNoOpenBookings(eventId: string, change: string): Promise<void> {
    const open = (await this.deps.bookings.list()).filter((booking) => booking.eventId === eventId && openStatuses.includes(booking.status));
    if (open.length > 0) throw new ConflictError(`This event cannot be ${change} while it has open bookings (${open.map((booking) => booking.vendorName).join(", ")}). Cancel them first.`);
  }

  private async saveTables(event: WeddingEvent, tableCount: number, seats: number): Promise<void> {
    for (const table of (await this.deps.tables.list()).filter((item) => item.eventId === event.id && item.number > tableCount)) await this.deps.tables.delete(table.id);
    for (let number = 1; number <= tableCount; number += 1) {
      await this.deps.tables.save({ id: `table-${event.id}-${number}`, weddingId: event.weddingId, eventId: event.id, number, seats });
    }
  }

  private validate(input: WeddingEventInput, current: WeddingEvent | null): WeddingEventInput {
    const event: WeddingEventInput = {
      name: requiredText(input.name, "Event name", 120),
      date: validDate(input.date, "Event date"),
      startTime: validTime(input.startTime, "Start time"),
      endTime: validTime(input.endTime, "End time"),
      venue: requiredText(input.venue, "Event venue", 120),
      city: requiredText(input.city, "Event city", 80),
      guestCapacity: wholeNumber(input.guestCapacity, "Guest capacity", 1, 5000),
      tableCount: wholeNumber(input.tableCount, "Table count", 1, 500),
      seatsPerTable: wholeNumber(input.seatsPerTable, "Seats per table", 1, 50),
      budget: wholeNumber(input.budget, "Event budget", 0),
    };
    if (event.date !== current?.date && event.date < today(this.deps.clock)) throw new ValidationError("Choose an event date that has not passed.");
    if (event.endTime <= event.startTime) throw new ValidationError("The end time must be after the start time.");
    if (event.guestCapacity > event.tableCount * event.seatsPerTable) throw new ValidationError("Guest capacity cannot be more than the seats at the tables.");
    return event;
  }

  private async getOwn(eventId: string): Promise<WeddingEvent> {
    const event = await this.deps.events.getById(eventId);
    if (!event) throw new NotFoundError("event");
    await requireWedding(this.deps.weddings, this.identity, event.weddingId);
    return event;
  }
}

function validTime(value: string, label: string): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new ValidationError(`${label} must be a valid time.`);
  return value;
}

/** Used when an event shrinks and when a guest is added. */
export function assertGuestsFit(event: EventDetails, guests: Guest[]): void {
  const places = guests.filter((guest) => guest.status !== "Declined").flatMap((guest) => guest.attendance.filter((item) => item.eventId === event.id));
  if (places.length > event.guestCapacity) throw new ConflictError(`${event.name} is at guest capacity (${event.guestCapacity}).`);
  const seated = new Map<number, number>();
  for (const { tableNumber } of places) {
    if (tableNumber === null) continue;
    if (!Number.isInteger(tableNumber) || tableNumber < 1 || tableNumber > event.tableCount) {
      throw new ValidationError(`${event.name}: table number must be between 1 and ${event.tableCount}.`);
    }
    const count = (seated.get(tableNumber) ?? 0) + 1;
    if (count > event.seatsPerTable) throw new ConflictError(`${event.name}, table ${tableNumber} is full (${event.seatsPerTable} seats).`);
    seated.set(tableNumber, count);
  }
}



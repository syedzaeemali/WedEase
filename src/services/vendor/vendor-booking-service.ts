import type { Identity } from "../../features/auth/model.ts";
import { isServiceBooked, newestFirst, type Booking } from "../../features/booking/model.ts";
import { localToday } from "../../lib/dates.ts";
import { ValidationError } from "../../lib/validation.ts";
import type { CollectionRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireVendorId } from "../auth/access-policy.ts";
import { transitionBooking, type BookingAction } from "../booking/booking-lifecycle.ts";

export class VendorBookingService {
  private readonly vendorId: string;
  private readonly bookings: CollectionRepository<Booking>;
  private readonly now: () => Date;

  constructor(identity: Identity, bookings: CollectionRepository<Booking>, now: () => Date = () => new Date()) {
    this.vendorId = requireVendorId(identity);
    this.bookings = bookings;
    this.now = now;
  }

  async list(): Promise<Booking[]> {
    return newestFirst((await this.bookings.list()).filter((booking) => booking.vendorId === this.vendorId));
  }

  async changeStatus(bookingId: string, action: BookingAction, reason?: string): Promise<void> {
    const booking = await this.bookings.getById(bookingId);
    if (!booking) throw new ValidationError("That booking no longer exists.");
    if (booking.vendorId !== this.vendorId) throw new AccessDeniedError();
    const now = this.now();
    const updated = transitionBooking(booking, action, {
      party: "vendor", reason, today: localToday(now), now: now.toISOString(),
    });
    if (action === "accept" && isServiceBooked(await this.bookings.list(), booking.serviceId, booking.eventDate)) {
      throw new ValidationError(`${booking.serviceName} already has a confirmed booking on ${booking.eventDate}.`);
    }
    await this.bookings.save(updated);
  }
}

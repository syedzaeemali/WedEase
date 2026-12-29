import { hasStrings, isAmount, isRecord, isStringOrNull } from "../../lib/guards.ts";

export const bookingStatuses = ["pending", "confirmed", "rejected", "completed", "cancelled"] as const;
export type BookingStatus = (typeof bookingStatuses)[number];
export type BookingParty = "couple" | "vendor";

/** Shared contract: the Couple Portal creates it, the Vendor Portal updates its status. */
export type Booking = {
  id: string;
  vendorId: string;
  coupleId: string;
  serviceId: string;
  packageId: string | null;
  // Names and price are snapshots. Later profile, service or package edits never rewrite history.
  vendorName: string;
  coupleName: string;
  serviceName: string;
  packageName: string | null;
  totalPrice: number;
  /** Guests for "per guest", hours for "per hour", otherwise 1. */
  quantity: number;
  /** Local calendar date, YYYY-MM-DD. */
  eventDate: string;
  status: BookingStatus;
  statusReason: string | null;
  cancelledBy: BookingParty | null;
  /** ISO timestamps in UTC. */
  createdAt: string;
  updatedAt: string;
};

export type BookingRequestInput = {
  vendorId: string;
  serviceId: string;
  packageId: string | null;
  eventDate: string;
  quantity: number;
};

export function countByStatus(bookings: Booking[]): Record<BookingStatus, number> {
  const counts: Record<BookingStatus, number> = { pending: 0, confirmed: 0, rejected: 0, completed: 0, cancelled: 0 };
  for (const booking of bookings) counts[booking.status] += 1;
  return counts;
}

export function newestFirst(bookings: Booking[]): Booking[] {
  return [...bookings].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

/** A service can hold one confirmed booking per date. */
export function isServiceBooked(bookings: Booking[], serviceId: string, eventDate: string): boolean {
  return bookings.some((booking) =>
    booking.serviceId === serviceId && booking.eventDate === eventDate && booking.status === "confirmed");
}

export function isBooking(value: unknown): value is Booking {
  return isRecord(value) &&
    hasStrings(value, ["id", "vendorId", "coupleId", "serviceId", "vendorName", "coupleName", "serviceName", "eventDate", "createdAt", "updatedAt"]) &&
    [value.packageId, value.packageName, value.statusReason, value.cancelledBy].every(isStringOrNull) &&
    isAmount(value.totalPrice) && isAmount(value.quantity) && bookingStatuses.includes(value.status as BookingStatus);
}

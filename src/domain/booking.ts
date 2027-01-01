import { shape } from "../lib/guards.ts";
import type { Lifecycle } from "./lifecycle.ts";

export const bookingStatuses = ["requested", "quoted", "accepted", "deposit paid", "confirmed", "completed", "declined", "cancelled"] as const;
export type BookingStatus = (typeof bookingStatuses)[number];
export type BookingParty = "couple" | "vendor";

/** Shared contract between the couple and the vendor. Names and price are snapshots, so later edits never rewrite history. */
export type Booking = {
  id: string;
  vendorId: string;
  coupleId: string;
  weddingId: string;
  eventId: string | null;
  serviceId: string;
  packageId: string | null;
  vendorName: string;
  coupleName: string;
  serviceName: string;
  packageName: string | null;
  category: string;
  bundleName: string | null;
  discountPercent: number;
  /** Guests for "per guest", hours for "per hour", otherwise 1. */
  quantity: number;
  /** When true, the quantity follows the confirmed guests of the event until a quotation is accepted. */
  followsGuests: boolean;
  /** Local calendar date, YYYY-MM-DD. */
  eventDate: string;
  notes: string;
  /** The estimate until a quotation is accepted, then the agreed price. */
  totalPrice: number;
  status: BookingStatus;
  statusReason: string | null;
  cancelledBy: BookingParty | null;
  createdAt: string;
  updatedAt: string;
};

export type BookingRequestInput = {
  vendorId: string;
  serviceId: string;
  packageId: string | null;
  eventId: string | null;
  eventDate: string;
  quantity: number;
  followsGuests: boolean;
  notes: string;
  /** The couple has seen the over-budget warning and wants to continue. */
  acceptOverBudget: boolean;
};

export type PriceLine = { label: string; amount: number };

export const quotationStatuses = ["sent", "accepted", "countered", "rejected", "expired"] as const;
export type QuotationStatus = (typeof quotationStatuses)[number];
export const quotationLifecycle: Lifecycle<QuotationStatus> = {
  sent: ["accepted", "countered", "rejected", "expired"], accepted: [], countered: [], rejected: [], expired: [],
};
export type Quotation = {
  id: string;
  bookingId: string;
  vendorId: string;
  coupleId: string;
  lines: PriceLine[];
  total: number;
  note: string;
  validUntil: string;
  status: QuotationStatus;
  counterAmount: number | null;
  counterNote: string | null;
  createdAt: string;
};
export type QuotationInput = { baseAmount: number; extras: PriceLine[]; discountPercent: number; validDays: number; note: string };

export const instalmentStatuses = ["scheduled", "paid", "overdue", "refunded"] as const;
export type InstalmentStatus = (typeof instalmentStatuses)[number];
export const instalmentLifecycle: Lifecycle<InstalmentStatus> = {
  scheduled: ["paid", "overdue"], overdue: ["paid"], paid: ["refunded"], refunded: [],
};
/** One row of a payment schedule. */
export type Instalment = {
  id: string;
  bookingId: string;
  vendorId: string;
  coupleId: string;
  label: string;
  kind: "deposit" | "instalment";
  amount: number;
  dueDate: string;
  status: InstalmentStatus;
};
/** Money that moved. Simulated only: WedEase never takes a real payment. */
export type Payment = { id: string; bookingId: string; vendorId: string; coupleId: string; kind: "payment" | "refund"; amount: number; at: string };

export type Message = { id: string; bookingId: string; senderId: string; senderName: string; text: string; createdAt: string };

export const isBooking = shape<Booking>({
  id: "string", vendorId: "string", coupleId: "string", weddingId: "string", eventId: "string?", serviceId: "string", packageId: "string?",
  vendorName: "string", coupleName: "string", serviceName: "string", packageName: "string?", category: "string", bundleName: "string?",
  discountPercent: "amount", quantity: "amount", followsGuests: "boolean", eventDate: "string", notes: "string", totalPrice: "amount",
  status: bookingStatuses, statusReason: "string?", cancelledBy: "string?", createdAt: "string", updatedAt: "string",
});
export const isQuotation = shape<Quotation>({
  id: "string", bookingId: "string", vendorId: "string", coupleId: "string", lines: "list", total: "amount", note: "string",
  validUntil: "string", status: quotationStatuses, counterAmount: "amount?", counterNote: "string?", createdAt: "string",
});
export const isInstalment = shape<Instalment>({
  id: "string", bookingId: "string", vendorId: "string", coupleId: "string", label: "string", kind: ["deposit", "instalment"],
  amount: "amount", dueDate: "string", status: instalmentStatuses,
});
export const isPayment = shape<Payment>({ id: "string", bookingId: "string", vendorId: "string", coupleId: "string", kind: ["payment", "refund"], amount: "amount", at: "string" });
export const isMessage = shape<Message>({ id: "string", bookingId: "string", senderId: "string", senderName: "string", text: "string", createdAt: "string" });

/** Statuses in which the couple and vendor have agreed, so the vendor's date is taken. */
const agreedStatuses: readonly BookingStatus[] = ["accepted", "deposit paid", "confirmed", "completed"];
export const openStatuses: readonly BookingStatus[] = ["requested", "quoted", "accepted", "deposit paid", "confirmed"];

export function isAgreed(booking: Booking): boolean {
  return agreedStatuses.includes(booking.status);
}

/** Two couples cannot hold the same vendor on the same date, whichever service they booked. */
export function isVendorTaken(bookings: Booking[], vendorId: string, date: string, exceptCoupleId?: string): boolean {
  return bookings.some((booking) => booking.vendorId === vendorId && booking.eventDate === date &&
    booking.coupleId !== exceptCoupleId && isAgreed(booking));
}

export function newestFirst<T extends { createdAt: string }>(records: T[]): T[] {
  return [...records].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

/** Money received for a booking after refunds. */
export function netPaid(payments: Payment[], bookingId?: string): number {
  return payments.filter((payment) => !bookingId || payment.bookingId === bookingId)
    .reduce((sum, payment) => sum + (payment.kind === "payment" ? payment.amount : -payment.amount), 0);
}

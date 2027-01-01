import type { Identity } from "../../domain/auth.ts";
import type { Booking, Instalment } from "../../domain/booking.ts";
import type { PricingPackage, VendorProfile, VendorService } from "../../domain/vendor.ts";
import { addDays, daysBetween } from "../../lib/dates.ts";

type BookingParts = Pick<Booking, "weddingId" | "eventId" | "eventDate" | "quantity" | "followsGuests" | "notes" | "totalPrice" | "bundleName" | "discountPercent"> & {
  couple: Identity; vendor: VendorProfile; service: VendorService; selectedPackage: PricingPackage | null;
};

/** Simple Factory: every new booking starts as "requested" with an ID, timestamps and name snapshots. */
export function createBooking({ couple, vendor, service, selectedPackage, ...parts }: BookingParts, createId: () => string, now: string): Booking {
  return {
    ...parts,
    id: `booking-${createId()}`,
    vendorId: vendor.id, coupleId: couple.id, serviceId: service.id, packageId: selectedPackage?.id ?? null,
    vendorName: vendor.businessName, coupleName: couple.name, serviceName: service.name, packageName: selectedPackage?.name ?? null,
    category: service.category, status: "requested", statusReason: null, cancelledBy: null, createdAt: now, updatedAt: now,
  };
}

const depositDays = 3;
const finalDaysBefore = 7;
const longPlanDays = 60;

/** Simple Factory: a deposit, then one or two instalments that always add up to the agreed price. */
export function createPaymentPlan(booking: Booking, depositPercent: number, today: string, createId: () => string): Instalment[] {
  const row = (label: string, kind: Instalment["kind"], amount: number, dueDate: string): Instalment => ({
    id: `instalment-${createId()}`, bookingId: booking.id, vendorId: booking.vendorId, coupleId: booking.coupleId, label, kind, amount, dueDate, status: "scheduled",
  });
  const earlier = (left: string, right: string) => left < right ? left : right;
  const later = (left: string, right: string) => left > right ? left : right;
  const deposit = Math.round((booking.totalPrice * depositPercent) / 100);
  const rest = booking.totalPrice - deposit;
  const finalDate = later(today, addDays(booking.eventDate, -finalDaysBefore));
  const plan = [row("Deposit", "deposit", deposit, earlier(addDays(today, depositDays), booking.eventDate))];
  const days = daysBetween(today, booking.eventDate);
  if (days <= longPlanDays) return rest > 0 ? [...plan, row("Final payment", "instalment", rest, finalDate)] : plan;
  const half = Math.round(rest / 2);
  return [...plan, row("Second payment", "instalment", half, addDays(today, Math.round(days / 2))), row("Final payment", "instalment", rest - half, finalDate)];
}

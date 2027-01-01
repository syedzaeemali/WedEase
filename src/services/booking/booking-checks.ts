import { isVendorTaken, openStatuses, type Booking } from "../../domain/booking.ts";
import { isOpen, type BlockedDate, type PricingPackage, type VendorProfile, type VendorService } from "../../domain/vendor.ts";
import { ConflictError, ValidationError } from "../../lib/errors.ts";

export type BookingCheckContext = {
  coupleId: string;
  vendor: VendorProfile | null;
  service: VendorService | null;
  selectedPackage: PricingPackage | null;
  packageWanted: boolean;
  eventDate: string;
  today: string;
  /** Guests the service must handle, or null when the number is not known. */
  guests: number | null;
  bookings: Booking[];
  blockedDates: BlockedDate[];
  estimate: number;
  /** Money left in the service's budget category, or null when the couple set no budget for it. */
  budgetLeft: number | null;
  acceptOverBudget: boolean;
};

/** Chain of Responsibility: each link checks one rule, then passes the request on. */
abstract class BookingCheck {
  private following: BookingCheck | null = null;

  then(next: BookingCheck): BookingCheck {
    this.following = next;
    return next;
  }

  run(context: BookingCheckContext): void {
    this.check(context);
    this.following?.run(context);
  }

  protected abstract check(context: BookingCheckContext): void;
}

class ApprovalCheck extends BookingCheck {
  protected check({ vendor, service, selectedPackage, packageWanted }: BookingCheckContext): void {
    if (!vendor || vendor.status !== "approved") throw new ConflictError("This vendor is not taking bookings.");
    if (!service || service.vendorId !== vendor.id || !isOpen(service)) throw new ConflictError("This service is not available.");
    if (packageWanted && selectedPackage?.serviceId !== service.id) throw new ConflictError("This package is no longer available.");
  }
}

class AvailabilityCheck extends BookingCheck {
  protected check({ vendor, service, eventDate, today, bookings, blockedDates, coupleId }: BookingCheckContext): void {
    if (eventDate < today) throw new ValidationError("Choose an event date that has not passed.");
    if (blockedDates.some((blocked) => blocked.vendorId === vendor!.id && blocked.date === eventDate)) {
      throw new ConflictError(`${vendor!.businessName} is not working on ${eventDate}.`);
    }
    if (isVendorTaken(bookings, vendor!.id, eventDate, coupleId)) {
      throw new ConflictError(`${vendor!.businessName} is already booked by another couple on ${eventDate}.`);
    }
    if (bookings.some((booking) => booking.coupleId === coupleId && booking.serviceId === service!.id &&
      booking.eventDate === eventDate && openStatuses.includes(booking.status))) {
      throw new ConflictError("You already have an open booking for this service on that date.");
    }
  }
}

class CapacityCheck extends BookingCheck {
  protected check({ service, guests }: BookingCheckContext): void {
    if (guests !== null && service!.maxGuests !== null && guests > service!.maxGuests) {
      throw new ConflictError(`${service!.name} can serve at most ${service!.maxGuests} guests, and you need ${guests}.`);
    }
  }
}

/** Marks the one refusal the couple may override. */
export class OverBudgetError extends ConflictError {}

class BudgetCheck extends BookingCheck {
  protected check({ estimate, budgetLeft, acceptOverBudget, service }: BookingCheckContext): void {
    if (budgetLeft !== null && estimate > budgetLeft && !acceptOverBudget) {
      throw new OverBudgetError(`This is Rs. ${(estimate - Math.max(budgetLeft, 0)).toLocaleString("en-PK")} more than you have left for ${service!.category}.`);
    }
  }
}

/** A new rule is a new class and one more `then`. */
export function createBookingChecks(): { run(context: BookingCheckContext): void } {
  const first = new ApprovalCheck();
  first.then(new AvailabilityCheck()).then(new CapacityCheck()).then(new BudgetCheck());
  return first;
}

import type { Identity } from "../../features/auth/model.ts";
import { isServiceBooked, newestFirst, type Booking, type BookingRequestInput } from "../../features/booking/model.ts";
import { toPublicVendor, type PricingPackage, type VendorProfile, type VendorService } from "../../features/vendor/model.ts";
import { localToday } from "../../lib/dates.ts";
import { validDate, ValidationError, wholeNumber } from "../../lib/validation.ts";
import type { CollectionRepository, ReadRepository } from "../../repositories/shared/collection-repository.ts";
import { AccessDeniedError, requireRole } from "../auth/access-policy.ts";
import type { BookingFactory } from "../booking/booking-factory.ts";
import { transitionBooking } from "../booking/booking-lifecycle.ts";
import type { VendorPricingStrategyRegistry } from "./vendor-pricing-strategy.ts";

type Dependencies = {
  vendors: ReadRepository<VendorProfile>;
  services: ReadRepository<VendorService>;
  packages: ReadRepository<PricingPackage>;
  bookings: CollectionRepository<Booking>;
  factory: BookingFactory;
  pricing: VendorPricingStrategyRegistry;
  now?: () => Date;
};

export class BookingRequestService {
  private readonly couple: Identity;
  private readonly deps: Dependencies;
  private readonly now: () => Date;

  constructor(couple: Identity, deps: Dependencies) {
    requireRole(couple, "couple");
    this.couple = couple;
    this.deps = deps;
    this.now = deps.now ?? (() => new Date());
  }

  async list(): Promise<Booking[]> {
    return newestFirst((await this.deps.bookings.list()).filter((booking) => booking.coupleId === this.couple.id));
  }

  async request(input: BookingRequestInput): Promise<void> {
    const eventDate = validDate(input.eventDate, "Event date");
    if (eventDate < localToday(this.now())) throw new ValidationError("Choose an event date that has not passed.");
    const quantity = wholeNumber(input.quantity, "Quantity", 1);

    const vendor = await this.deps.vendors.getById(input.vendorId);
    if (!vendor || vendor.status !== "active") throw new ValidationError("This vendor is not available.");
    const service = await this.deps.services.getById(input.serviceId);
    if (!service || service.vendorId !== vendor.id || !service.available) {
      throw new ValidationError("This service is not available.");
    }
    const selectedPackage = input.packageId ? await this.deps.packages.getById(input.packageId) : null;
    if (input.packageId && selectedPackage?.serviceId !== service.id) {
      throw new ValidationError("This package is no longer available.");
    }

    const bookings = await this.deps.bookings.list();
    if (isServiceBooked(bookings, service.id, eventDate)) {
      throw new ValidationError(`${service.name} is already booked on ${eventDate}.`);
    }
    if (bookings.some((booking) => booking.coupleId === this.couple.id && booking.serviceId === service.id &&
      booking.eventDate === eventDate && booking.status === "pending")) {
      throw new ValidationError("You already have a pending request for this service on that date.");
    }

    // The price is worked out here from the vendor's saved record; the screen cannot supply one.
    const quote = selectedPackage
      ? { quantity: 1, amount: selectedPackage.price }
      : this.deps.pricing.quote(service, { guestCount: quantity, hours: quantity });
    await this.deps.bookings.save(this.deps.factory.create({
      couple: this.couple,
      vendor: toPublicVendor(vendor),
      service,
      selectedPackage,
      eventDate,
      quantity: quote.quantity,
      totalPrice: quote.amount,
    }));
  }

  async cancel(bookingId: string, reason?: string): Promise<void> {
    const booking = await this.deps.bookings.getById(bookingId);
    if (!booking) throw new ValidationError("That booking no longer exists.");
    if (booking.coupleId !== this.couple.id) throw new AccessDeniedError();
    const now = this.now();
    await this.deps.bookings.save(transitionBooking(booking, "cancel", {
      party: "couple", reason, today: localToday(now), now: now.toISOString(),
    }));
  }
}

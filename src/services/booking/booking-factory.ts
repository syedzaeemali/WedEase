import type { Identity } from "../../features/auth/model.ts";
import type { Booking } from "../../features/booking/model.ts";
import type { PricingPackage, PublicVendor, VendorService } from "../../features/vendor/model.ts";

type BookingParts = {
  couple: Identity;
  vendor: PublicVendor;
  service: VendorService;
  selectedPackage: PricingPackage | null;
  eventDate: string;
  quantity: number;
  totalPrice: number;
};

/** Factory: every new booking gets an ID, "pending" status, timestamps and its name/price snapshots here. */
export class BookingFactory {
  private readonly createId: () => string;
  private readonly now: () => string;

  constructor(createId: () => string = () => crypto.randomUUID(), now: () => string = () => new Date().toISOString()) {
    this.createId = createId;
    this.now = now;
  }

  create({ couple, vendor, service, selectedPackage, eventDate, quantity, totalPrice }: BookingParts): Booking {
    const timestamp = this.now();
    return {
      id: `booking-${this.createId()}`,
      vendorId: vendor.id,
      coupleId: couple.id,
      serviceId: service.id,
      packageId: selectedPackage?.id ?? null,
      vendorName: vendor.businessName,
      coupleName: couple.name,
      serviceName: service.name,
      packageName: selectedPackage?.name ?? null,
      totalPrice,
      quantity,
      eventDate,
      status: "pending",
      statusReason: null,
      cancelledBy: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  }
}

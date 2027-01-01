import type { Identity } from "../../domain/auth.ts";
import type { BookingRequestInput } from "../../domain/booking.ts";
import { isOpen } from "../../domain/vendor.ts";
import { AppError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { wholeNumber } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { CoupleBookingService } from "../booking/couple-booking-service.ts";
import { buildBundle } from "../pricing/bundle-price.ts";
import type { PriceCalculator } from "../pricing/price-calculator.ts";
import { today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

export type BundleChoice = { eventId: string | null; eventDate: string; guests: number; hours: number; acceptOverBudget: boolean };
export type BundleOffer = {
  id: string; name: string; tagline: string; discountPercent: number; listPrice: number; bundlePrice: number;
  services: { serviceId: string; serviceName: string; vendorName: string; price: number; discountPercent: number }[];
};

/** Bundles join services from several vendors. Choosing one sends a discounted request to each vendor. */
export class BundleService {
  private readonly deps: Needs<"bundles" | "services" | "vendors">;
  private readonly prices: PriceCalculator;
  private readonly bookings: CoupleBookingService;

  constructor(couple: Identity, deps: Needs<"bundles" | "services" | "vendors">, prices: PriceCalculator, bookings: CoupleBookingService) {
    requireRole(couple, "couple");
    this.deps = deps;
    this.prices = prices;
    this.bookings = bookings;
  }

  async list(choice: Pick<BundleChoice, "eventDate" | "guests" | "hours">): Promise<BundleOffer[]> {
    const [bundles, services, vendors] = await Promise.all([this.deps.bundles.list(), this.deps.services.list(), this.deps.vendors.list()]);
    const context = { guests: wholeNumber(choice.guests, "Guests", 1, 5000), hours: wholeNumber(choice.hours, "Hours", 1, 72) };
    const date = choice.eventDate || today(this.deps.clock);
    const priceOf = (serviceId: string) => {
      const service = services.find((item) => item.id === serviceId);
      const vendor = vendors.find((item) => item.id === service?.vendorId);
      return service && vendor ? this.prices.estimate(service, null, vendor, date, context).total : 0;
    };
    const canBook = (serviceId: string) => {
      const service = services.find((item) => item.id === serviceId);
      return Boolean(service && isOpen(service) && vendors.find((item) => item.id === service.vendorId)?.status === "approved");
    };
    return bundles.flatMap((bundle): BundleOffer[] => {
      const parts = buildBundle(bundle, bundles, priceOf);
      const leaves = parts.getServices();
      if (!leaves.every((leaf) => canBook(leaf.serviceId))) return [];
      return [{
        id: bundle.id, name: bundle.name, tagline: bundle.tagline, discountPercent: bundle.discountPercent,
        listPrice: leaves.reduce((sum, leaf) => sum + leaf.price, 0), bundlePrice: parts.getPrice(),
        services: leaves.map((leaf) => {
          const service = services.find((item) => item.id === leaf.serviceId)!;
          return { ...leaf, serviceName: service.name, vendorName: vendors.find((vendor) => vendor.id === service.vendorId)!.businessName };
        }),
      }];
    });
  }

  /** Each vendor answers on their own, so the result names the requests that could not be sent. */
  async choose(bundleId: string, choice: BundleChoice): Promise<{ sent: string[]; failed: string[] }> {
    const offer = (await this.list(choice)).find((item) => item.id === bundleId);
    if (!offer) throw new NotFoundError("package");
    const services = await this.deps.services.list();
    const sent: string[] = [];
    const failed: string[] = [];
    for (const leaf of offer.services) {
      const service = services.find((item) => item.id === leaf.serviceId)!;
      const input: BookingRequestInput = {
        vendorId: service.vendorId, serviceId: service.id, packageId: null, eventId: choice.eventId, eventDate: choice.eventDate,
        quantity: service.unit === "per hour" ? choice.hours : choice.guests, followsGuests: false, notes: `Part of the ${offer.name} package.`, acceptOverBudget: choice.acceptOverBudget,
      };
      try {
        await this.bookings.request(input, { name: offer.name, discountPercent: leaf.discountPercent });
        sent.push(leaf.serviceName);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        failed.push(`${leaf.serviceName}: ${error.message}`);
      }
    }
    if (sent.length === 0) throw new ConflictError(failed.join(" "));
    return { sent, failed };
  }
}

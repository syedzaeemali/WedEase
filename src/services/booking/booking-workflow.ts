import {
  isVendorTaken, netPaid, newestFirst, instalmentLifecycle, quotationLifecycle,
  type Booking, type BookingParty, type Instalment, type Quotation, type QuotationStatus,
} from "../../domain/booking.ts";
import { move } from "../../domain/lifecycle.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText } from "../../lib/validation.ts";
import type { PriceCalculator } from "../pricing/price-calculator.ts";
import { FullRefund, TieredRefund } from "../pricing/refund-strategy.ts";
import { timestamp, today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";
import { nextStatus, type BookingAction } from "./booking-state.ts";
import type { BookingFile } from "./couple-booking-service.ts";

export type BookingWorkflowNeeds = Needs<"bookings" | "quotations" | "instalments" | "payments" | "vendors" | "services" | "packages">;

/** Steps shared by the couple's and the vendor's booking services. It checks no identity: its callers do. */
export class BookingWorkflow {
  private readonly deps: BookingWorkflowNeeds;
  private readonly prices: PriceCalculator;

  constructor(deps: BookingWorkflowNeeds, prices: PriceCalculator) {
    this.deps = deps;
    this.prices = prices;
  }

  async files(bookings: Booking[]): Promise<BookingFile[]> {
    const [quotations, instalments, payments] = await Promise.all([this.deps.quotations.list(), this.deps.instalments.list(), this.deps.payments.list()]);
    return newestFirst(bookings).map((booking) => ({
      booking,
      quotation: newestFirst(quotations.filter((item) => item.bookingId === booking.id))[0] ?? null,
      instalments: instalments.filter((item) => item.bookingId === booking.id).sort((left, right) => left.dueDate.localeCompare(right.dueDate)),
      payments: payments.filter((item) => item.bookingId === booking.id),
      paid: netPaid(payments, booking.id),
    }));
  }

  /** The state decides first. `before` saves related records, then the booking is saved and the news is published. */
  async apply(booking: Booking, action: BookingAction, party: BookingParty, changes: Partial<Booking> = {}, before?: (next: Booking) => Promise<void>, reason?: string): Promise<Booking> {
    const status = nextStatus(booking, action, { party, reason, today: today(this.deps.clock) });
    const next: Booking = { ...booking, ...changes, status, updatedAt: timestamp(this.deps.clock) };
    await before?.(next);
    await this.deps.bookings.save(next);
    await this.deps.bus.publish({ type: "booking.changed", booking: next, by: party });
    return next;
  }

  async assertDateFree(booking: Booking): Promise<void> {
    if (isVendorTaken(await this.deps.bookings.list(), booking.vendorId, booking.eventDate, booking.coupleId)) {
      throw new ConflictError(`${booking.vendorName} is already booked by another couple on ${booking.eventDate}.`);
    }
  }

  async openQuotation(bookingId: string): Promise<Quotation> {
    const quotation = (await this.deps.quotations.list()).find((item) => item.bookingId === bookingId && item.status === "sent");
    if (!quotation) throw new NotFoundError("quotation");
    return quotation;
  }

  async closeQuotation(quotation: Quotation, status: QuotationStatus): Promise<void> {
    await this.deps.quotations.save({ ...quotation, status: move(quotationLifecycle, "quotation", quotation.status, status) });
  }

  async markPaid(instalment: Instalment): Promise<void> {
    await this.deps.instalments.save({ ...instalment, status: move(instalmentLifecycle, "payment", instalment.status, "paid") });
    await this.recordMoney(instalment, "payment", instalment.amount);
  }

  async refundFor(booking: Booking, party: BookingParty): Promise<{ percent: number; amount: number; paid: number }> {
    const paid = netPaid(await this.deps.payments.list(), booking.id);
    const vendor = await this.deps.vendors.getById(booking.vendorId);
    const strategy = party === "vendor" ? new FullRefund() : new TieredRefund(vendor?.refundTiers ?? []);
    const percent = strategy.getPercent(today(this.deps.clock), booking.eventDate);
    return { percent, paid, amount: Math.round((paid * percent) / 100) };
  }

  async cancel(booking: Booking, party: BookingParty, reasonText: string): Promise<void> {
    const reason = limitedText(reasonText, "Reason", 300);
    const refund = await this.refundFor(booking, party);
    const cancelled = await this.apply(booking, "cancel", party, { statusReason: reason || null, cancelledBy: party }, async () => {
      const open = (await this.deps.quotations.list()).find((item) => item.bookingId === booking.id && item.status === "sent");
      if (open) await this.closeQuotation(open, "rejected");
      for (const item of (await this.deps.instalments.list()).filter((row) => row.bookingId === booking.id)) {
        if (item.status === "paid" && refund.amount > 0) await this.deps.instalments.save({ ...item, status: move(instalmentLifecycle, "payment", item.status, "refunded") });
        if (item.status === "scheduled" || item.status === "overdue") await this.deps.instalments.delete(item.id);
      }
      if (refund.amount > 0) await this.recordMoney(booking, "refund", refund.amount);
    }, reason);
    if (refund.amount > 0) await this.deps.bus.publish({ type: "payment.refunded", booking: cancelled, amount: refund.amount });
  }

  /** Recalculates the estimate of a request after its quantity changed. */
  async reprice(booking: Booking, quantity: number): Promise<void> {
    const [vendor, service, selectedPackage] = await Promise.all([
      this.deps.vendors.getById(booking.vendorId), this.deps.services.getById(booking.serviceId),
      booking.packageId ? this.deps.packages.getById(booking.packageId) : null,
    ]);
    if (!vendor || !service) throw new NotFoundError("service");
    if (service.unit === "per guest" && service.maxGuests !== null && quantity > service.maxGuests) {
      throw new ConflictError(`${service.name} can serve at most ${service.maxGuests} guests, and you need ${quantity}.`);
    }
    const estimate = this.prices.estimate(service, selectedPackage, vendor, booking.eventDate, { guests: quantity, hours: quantity }, booking.discountPercent);
    await this.deps.bookings.save({ ...booking, quantity: estimate.quantity, totalPrice: estimate.total, updatedAt: timestamp(this.deps.clock) });
  }

  private async recordMoney(owner: { vendorId: string; coupleId: string; id: string; bookingId?: string }, kind: "payment" | "refund", amount: number): Promise<void> {
    await this.deps.payments.save({
      id: `payment-${this.deps.createId()}`, bookingId: owner.bookingId ?? owner.id, vendorId: owner.vendorId, coupleId: owner.coupleId,
      kind, amount, at: timestamp(this.deps.clock),
    });
  }
}

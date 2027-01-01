import type { Identity } from "../../domain/auth.ts";
import type { Booking, QuotationInput } from "../../domain/booking.ts";
import type { WeddingEvent } from "../../domain/wedding.ts";
import { addDays } from "../../lib/dates.ts";
import { AccessDeniedError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, requiredText, wholeNumber } from "../../lib/validation.ts";
import { requireVendorId } from "../auth/access-policy.ts";
import type { PriceCalculator } from "../pricing/price-calculator.ts";
import { timestamp, today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";
import type { BookingWorkflow, BookingWorkflowNeeds } from "./booking-workflow.ts";
import type { BookingFile } from "./couple-booking-service.ts";

export type VendorBookingFile = BookingFile & { event: WeddingEvent | null };
export type Earnings = { received: number; expected: number; completed: Booking[]; byMonth: { month: string; amount: number }[] };

/** Everything a vendor can do with the bookings addressed to them. */
export class VendorBookingService {
  private readonly vendorId: string;
  private readonly deps: BookingWorkflowNeeds & Needs<"events">;
  private readonly prices: PriceCalculator;
  private readonly workflow: BookingWorkflow;

  constructor(identity: Identity, deps: BookingWorkflowNeeds & Needs<"events">, prices: PriceCalculator, workflow: BookingWorkflow) {
    this.vendorId = requireVendorId(identity);
    this.deps = deps;
    this.prices = prices;
    this.workflow = workflow;
  }

  async list(): Promise<VendorBookingFile[]> {
    const [bookings, events] = await Promise.all([this.deps.bookings.list(), this.deps.events.list()]);
    return (await this.workflow.files(bookings.filter((booking) => booking.vendorId === this.vendorId)))
      .map((file) => ({ ...file, event: events.find((event) => event.id === file.booking.eventId) ?? null }));
  }

  /** Starting values for the quotation form: list price for the requested quantity, before surcharge and tax. */
  async suggestQuotation(bookingId: string): Promise<QuotationInput> {
    const booking = await this.own(bookingId);
    const [service, selectedPackage] = await Promise.all([this.deps.services.getById(booking.serviceId), booking.packageId ? this.deps.packages.getById(booking.packageId) : null]);
    return {
      baseAmount: selectedPackage?.price ?? (service ? service.startingPrice * booking.quantity : booking.totalPrice),
      extras: [], discountPercent: Math.round(booking.discountPercent), validDays: 14, note: "",
    };
  }

  /** The total is worked out here from the lines, so a typed total can never disagree with them. */
  async previewQuotation(bookingId: string, input: QuotationInput) {
    const booking = await this.own(bookingId);
    const vendor = await this.deps.vendors.getById(this.vendorId);
    if (!vendor) throw new NotFoundError("vendor");
    const extras = input.extras.map((line) => ({ label: requiredText(line.label, "Extra item", 80), amount: wholeNumber(line.amount, "Extra item price", 1) }));
    return this.prices.build(
      booking.packageName ? `${booking.serviceName}: ${booking.packageName}` : booking.serviceName,
      wholeNumber(input.baseAmount, "Base price", 1), extras, vendor, booking.eventDate, wholeNumber(input.discountPercent, "Discount", 0, 90),
    );
  }

  async sendQuotation(bookingId: string, input: QuotationInput): Promise<void> {
    const booking = await this.own(bookingId);
    const { lines, total } = await this.previewQuotation(bookingId, input);
    const validDays = wholeNumber(input.validDays, "Valid for (days)", 1, 60);
    await this.workflow.assertDateFree(booking);
    const now = today(this.deps.clock);
    const limit = addDays(now, validDays);
    const quotation = {
      id: `quotation-${this.deps.createId()}`, bookingId, vendorId: this.vendorId, coupleId: booking.coupleId, lines, total,
      note: limitedText(input.note, "Note", 400), validUntil: limit < booking.eventDate ? limit : booking.eventDate,
      status: "sent" as const, counterAmount: null, counterNote: null, createdAt: timestamp(this.deps.clock),
    };
    const quoted = await this.workflow.apply(booking, "quote", "vendor", {}, () => this.deps.quotations.save(quotation));
    await this.deps.bus.publish({ type: "quotation.sent", quotation, booking: quoted });
  }

  async decline(bookingId: string, reason: string): Promise<void> {
    const booking = await this.own(bookingId);
    const statusReason = limitedText(reason, "Reason", 300);
    await this.workflow.apply(booking, "decline", "vendor", { statusReason }, async () => {
      if (booking.status === "quoted") await this.workflow.closeQuotation(await this.workflow.openQuotation(bookingId), "rejected");
    }, statusReason);
  }

  async confirm(bookingId: string): Promise<void> {
    await this.workflow.apply(await this.own(bookingId), "confirm", "vendor");
  }

  async complete(bookingId: string): Promise<void> {
    await this.workflow.apply(await this.own(bookingId), "complete", "vendor");
  }

  async cancel(bookingId: string, reason: string): Promise<void> {
    await this.workflow.cancel(await this.own(bookingId), "vendor", reason);
  }

  async getEarnings(): Promise<Earnings> {
    const [payments, instalments, bookings] = await Promise.all([this.deps.payments.list(), this.deps.instalments.list(), this.deps.bookings.list()]);
    const own = payments.filter((payment) => payment.vendorId === this.vendorId);
    const months = new Map<string, number>();
    for (const payment of own) {
      const month = payment.at.slice(0, 7);
      months.set(month, (months.get(month) ?? 0) + (payment.kind === "payment" ? payment.amount : -payment.amount));
    }
    return {
      received: [...months.values()].reduce((sum, amount) => sum + amount, 0),
      expected: instalments.filter((item) => item.vendorId === this.vendorId && (item.status === "scheduled" || item.status === "overdue")).reduce((sum, item) => sum + item.amount, 0),
      completed: bookings.filter((booking) => booking.vendorId === this.vendorId && booking.status === "completed"),
      byMonth: [...months].map(([month, amount]) => ({ month, amount })).sort((left, right) => left.month.localeCompare(right.month)),
    };
  }

  private async own(bookingId: string): Promise<Booking> {
    const booking = await this.deps.bookings.getById(bookingId);
    if (!booking) throw new NotFoundError("booking");
    if (booking.vendorId !== this.vendorId) throw new AccessDeniedError();
    return booking;
  }
}

import type { Identity } from "../../domain/auth.ts";
import type { Booking, BookingRequestInput, Instalment, Payment, Quotation } from "../../domain/booking.ts";
import { confirmedGuests, summariseBudget, type Wedding } from "../../domain/wedding.ts";
import { AccessDeniedError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, validDate, wholeNumber } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import type { Estimate, PriceCalculator } from "../pricing/price-calculator.ts";
import { timestamp, today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";
import { createBookingChecks } from "./booking-checks.ts";
import { createBooking, createPaymentPlan } from "./booking-factory.ts";
import type { BookingWorkflow, BookingWorkflowNeeds } from "./booking-workflow.ts";

export type BookingFile = { booking: Booking; quotation: Quotation | null; instalments: Instalment[]; payments: Payment[]; paid: number };
type CoupleNeeds = BookingWorkflowNeeds & Needs<"services" | "packages" | "blockedDates" | "weddings" | "events" | "guests" | "budgets" | "expenses">;

/** Everything a couple can do with a booking. */
export class CoupleBookingService {
  private readonly couple: Identity;
  private readonly deps: CoupleNeeds;
  private readonly prices: PriceCalculator;
  private readonly workflow: BookingWorkflow;

  constructor(couple: Identity, deps: CoupleNeeds, prices: PriceCalculator, workflow: BookingWorkflow) {
    requireRole(couple, "couple");
    this.couple = couple;
    this.deps = deps;
    this.prices = prices;
    this.workflow = workflow;
  }

  async list(): Promise<BookingFile[]> {
    return this.workflow.files((await this.deps.bookings.list()).filter((booking) => booking.coupleId === this.couple.id));
  }

  /** The price shown before sending. The request works it out again, so a screen can never supply a price. */
  async estimate(input: BookingRequestInput, discountPercent = 0): Promise<Estimate> {
    const [vendor, service, selectedPackage] = await Promise.all([
      this.deps.vendors.getById(input.vendorId), this.deps.services.getById(input.serviceId),
      input.packageId ? this.deps.packages.getById(input.packageId) : null,
    ]);
    if (!vendor || !service) throw new NotFoundError("service");
    const quantity = await this.quantity(input);
    return this.prices.estimate(service, selectedPackage, vendor, input.eventDate || today(this.deps.clock), { guests: quantity, hours: quantity }, discountPercent);
  }

  async request(input: BookingRequestInput, bundle?: { name: string; discountPercent: number }): Promise<void> {
    const wedding = await this.wedding();
    const eventDate = validDate(input.eventDate, "Event date");
    const [vendor, service, selectedPackage, bookings, blockedDates, event, guests, budgets, expenses] = await Promise.all([
      this.deps.vendors.getById(input.vendorId), this.deps.services.getById(input.serviceId),
      input.packageId ? this.deps.packages.getById(input.packageId) : null,
      this.deps.bookings.list(), this.deps.blockedDates.list(), input.eventId ? this.deps.events.getById(input.eventId) : null,
      this.deps.guests.list(), this.deps.budgets.list(), this.deps.expenses.list(),
    ]);
    if (input.eventId && event?.weddingId !== wedding.id) throw new AccessDeniedError("Choose one of your own events.");
    const estimate = vendor && service ? await this.estimate(input, bundle?.discountPercent) : { quantity: 1, total: 0 };
    const budget = summariseBudget(budgets.filter((item) => item.weddingId === wedding.id), expenses.filter((item) => item.weddingId === wedding.id))
      .lines.find((line) => line.category === service?.category);
    const invited = input.eventId ? confirmedGuests(guests, input.eventId) : 0;
    createBookingChecks().run({
      coupleId: this.couple.id, vendor, service, selectedPackage, packageWanted: Boolean(input.packageId), eventDate, today: today(this.deps.clock),
      guests: service?.unit === "per guest" && !selectedPackage ? estimate.quantity : invited || null,
      bookings, blockedDates, estimate: estimate.total, budgetLeft: budget && budget.budget > 0 ? budget.remaining : null, acceptOverBudget: input.acceptOverBudget,
    });
    const booking = createBooking({
      couple: this.couple, vendor: vendor!, service: service!, selectedPackage, weddingId: wedding.id, eventId: event?.id ?? null, eventDate,
      quantity: estimate.quantity, followsGuests: input.followsGuests && service!.unit === "per guest" && !selectedPackage && Boolean(event),
      notes: limitedText(input.notes, "Notes", 600), totalPrice: estimate.total, bundleName: bundle?.name ?? null, discountPercent: bundle?.discountPercent ?? 0,
    }, this.deps.createId, timestamp(this.deps.clock));
    await this.deps.bookings.save(booking);
    await this.deps.bus.publish({ type: "booking.requested", booking });
  }

  async acceptQuotation(bookingId: string): Promise<void> {
    const booking = await this.own(bookingId);
    const quotation = await this.workflow.openQuotation(bookingId);
    const now = today(this.deps.clock);
    if (quotation.validUntil < now) throw new ConflictError(`This quotation expired on ${quotation.validUntil}. Ask the vendor for a new one.`);
    await this.workflow.assertDateFree(booking);
    const vendor = await this.deps.vendors.getById(booking.vendorId);
    if (vendor?.status !== "approved") throw new ConflictError("This vendor is not taking bookings.");
    await this.workflow.apply(booking, "accept", "couple", { totalPrice: quotation.total, followsGuests: false }, async (next) => {
      await this.workflow.closeQuotation(quotation, "accepted");
      for (const instalment of createPaymentPlan(next, vendor.depositPercent, now, this.deps.createId)) await this.deps.instalments.save(instalment);
    });
  }

  async counterOffer(bookingId: string, amount: number, note: string): Promise<void> {
    const booking = await this.own(bookingId);
    const quotation = await this.workflow.openQuotation(bookingId);
    const counterAmount = wholeNumber(amount, "Your offer", 1);
    const counterNote = limitedText(note, "Message", 400);
    if (counterAmount >= quotation.total) throw new ConflictError("A counter-offer must be lower than the quotation. Accept the quotation instead.");
    await this.workflow.apply(booking, "counter", "couple", {}, async () => {
      await this.workflow.closeQuotation({ ...quotation, counterAmount, counterNote }, "countered");
    });
    await this.deps.bus.publish({ type: "quotation.countered", quotation: { ...quotation, counterAmount, counterNote }, booking });
  }

  async rejectQuotation(bookingId: string, reason: string): Promise<void> {
    const booking = await this.own(bookingId);
    const quotation = await this.workflow.openQuotation(bookingId);
    await this.workflow.apply(booking, "decline", "couple", { statusReason: limitedText(reason, "Reason", 300) || null }, () => this.workflow.closeQuotation(quotation, "rejected"));
  }

  /** Simulated payment: it records the money and moves no real funds. */
  async pay(instalmentId: string): Promise<void> {
    const instalment = await this.deps.instalments.getById(instalmentId);
    if (!instalment) throw new NotFoundError("instalment");
    const booking = await this.own(instalment.bookingId);
    const deposit = (await this.deps.instalments.list()).find((item) => item.bookingId === booking.id && item.kind === "deposit");
    if (instalment.kind === "instalment" && deposit && deposit.status !== "paid") throw new ConflictError("Pay the deposit first.");
    const record = () => this.workflow.markPaid(instalment);
    if (instalment.kind === "deposit") await this.workflow.apply(booking, "payDeposit", "couple", {}, record);
    else await record();
    await this.deps.bus.publish({ type: "payment.received", booking, amount: instalment.amount });
  }

  /** What cancelling now would return, so the couple can decide with the number in front of them. */
  async previewRefund(bookingId: string): Promise<{ percent: number; amount: number; paid: number }> {
    const booking = await this.own(bookingId);
    return this.workflow.refundFor(booking, "couple");
  }

  async cancel(bookingId: string, reason: string): Promise<void> {
    await this.workflow.cancel(await this.own(bookingId), "couple", reason);
  }

  async updateQuantity(bookingId: string, quantity: number): Promise<void> {
    const booking = await this.own(bookingId);
    if (booking.status !== "requested") throw new ConflictError("The quantity can change only before the vendor sends a quotation.");
    await this.workflow.reprice({ ...booking, followsGuests: false }, wholeNumber(quantity, "Quantity", 1, 5000));
  }

  private async quantity(input: BookingRequestInput): Promise<number> {
    if (!input.followsGuests || !input.eventId) return wholeNumber(input.quantity, "Quantity", 1, 5000);
    const count = confirmedGuests(await this.deps.guests.list(), input.eventId);
    if (count === 0) throw new ConflictError("No guest is confirmed for this event yet. Enter the number yourself.");
    return count;
  }

  private async wedding(): Promise<Wedding> {
    const wedding = (await this.deps.weddings.list()).find((item) => item.coupleId === this.couple.id);
    if (!wedding) throw new NotFoundError("wedding");
    return wedding;
  }

  private async own(bookingId: string): Promise<Booking> {
    const booking = await this.deps.bookings.getById(bookingId);
    if (!booking) throw new NotFoundError("booking");
    if (booking.coupleId !== this.couple.id) throw new AccessDeniedError();
    return booking;
  }
}

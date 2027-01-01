import type { Identity } from "../../domain/auth.ts";
import { isVendorTaken } from "../../domain/booking.ts";
import type { BlockedDate, VendorProfile, VendorProfileInput, VendorTerms } from "../../domain/vendor.ts";
import { AccessDeniedError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, optionalImage, requiredText, validDate, validEmail, validPhone, ValidationError, wholeNumber } from "../../lib/validation.ts";
import { requireVendorId } from "../auth/access-policy.ts";
import { today } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

export type CalendarDay = { date: string; kind: "blocked" | "booked"; label: string; blockedId: string | null };

/** The vendor's own page: profile, prices and refund terms, and the days they work. */
export class VendorProfileService {
  private readonly vendorId: string;
  private readonly deps: Needs<"vendors" | "categories" | "blockedDates" | "bookings">;

  constructor(identity: Identity, deps: Needs<"vendors" | "categories" | "blockedDates" | "bookings">) {
    this.vendorId = requireVendorId(identity);
    this.deps = deps;
  }

  async getProfile(): Promise<VendorProfile> {
    const profile = await this.deps.vendors.getById(this.vendorId);
    if (!profile) throw new NotFoundError("vendor profile");
    return profile;
  }

  async listCategories(): Promise<string[]> {
    return (await this.deps.categories.list()).filter((category) => category.active).map((category) => category.name);
  }

  /** The ID and status come from the saved record, so a vendor cannot approve itself. */
  async updateProfile(input: VendorProfileInput): Promise<void> {
    const current = await this.getProfile();
    if (input.category !== current.category && !(await this.listCategories()).includes(input.category)) throw new ValidationError("Choose a valid business category.");
    await this.deps.vendors.save({
      ...current,
      businessName: requiredText(input.businessName, "Business name", 120),
      ownerName: requiredText(input.ownerName, "Owner name", 120),
      email: validEmail(input.email),
      phone: validPhone(input.phone),
      category: input.category,
      city: requiredText(input.city, "City", 80),
      description: limitedText(input.description, "Description", 600),
      image: optionalImage(input.image),
    });
  }

  async updateTerms(input: VendorTerms): Promise<void> {
    const peakMonths = [...new Set(input.peakMonths.map((month) => wholeNumber(month, "Month", 1, 12)))].sort((left, right) => left - right);
    const refundTiers = input.refundTiers.map((tier) => ({
      daysBefore: wholeNumber(tier.daysBefore, "Days before the event", 0, 365), refundPercent: wholeNumber(tier.refundPercent, "Refund", 0, 100),
    })).sort((left, right) => right.daysBefore - left.daysBefore);
    refundTiers.forEach((tier, index) => {
      const earlier = refundTiers[index - 1];
      if (earlier?.daysBefore === tier.daysBefore) throw new ValidationError("Each refund tier needs a different number of days.");
      if (earlier && tier.refundPercent > earlier.refundPercent) throw new ValidationError("Cancelling later cannot return more money than cancelling earlier.");
    });
    const vendor: VendorProfile = {
      ...(await this.getProfile()), peakMonths, refundTiers,
      peakSurchargePercent: wholeNumber(input.peakSurchargePercent, "Peak-season surcharge", 0, 100),
      taxPercent: wholeNumber(input.taxPercent, "Tax", 0, 50),
      depositPercent: wholeNumber(input.depositPercent, "Deposit", 5, 100),
    };
    await this.deps.vendors.save(vendor);
    await this.deps.bus.publish({ type: "vendor.rulesChanged", vendor });
  }

  async getCalendar(): Promise<CalendarDay[]> {
    const [blocked, bookings] = await Promise.all([this.deps.blockedDates.list(), this.deps.bookings.list()]);
    const booked = new Map<string, string>();
    for (const booking of bookings.filter((item) => item.vendorId === this.vendorId)) {
      if (isVendorTaken([booking], this.vendorId, booking.eventDate)) booked.set(booking.eventDate, booking.coupleName);
    }
    return [
      ...blocked.filter((item) => item.vendorId === this.vendorId).map((item): CalendarDay => ({ date: item.date, kind: "blocked", label: item.reason || "Not working", blockedId: item.id })),
      ...[...booked].map(([date, label]): CalendarDay => ({ date, kind: "booked", label, blockedId: null })),
    ].sort((left, right) => left.date.localeCompare(right.date));
  }

  async blockDate(dateText: string, reason: string): Promise<void> {
    const date = validDate(dateText, "Date");
    if (date < today(this.deps.clock)) throw new ValidationError("Choose a date that has not passed.");
    const same = (await this.getCalendar()).find((day) => day.date === date);
    if (same) throw new ConflictError(same.kind === "booked" ? `You have a booking on ${date}. Cancel it first.` : `${date} is already blocked.`);
    const blocked: BlockedDate = { id: `blocked-${this.deps.createId()}`, vendorId: this.vendorId, date, reason: limitedText(reason, "Reason", 120) };
    await this.deps.blockedDates.save(blocked);
  }

  async unblockDate(blockedId: string): Promise<void> {
    const blocked = await this.deps.blockedDates.getById(blockedId);
    if (!blocked) throw new NotFoundError("blocked date");
    if (blocked.vendorId !== this.vendorId) throw new AccessDeniedError();
    await this.deps.blockedDates.delete(blockedId);
  }
}

import type { Identity } from "../../domain/auth.ts";
import { AccessDeniedError, ConflictError, NotFoundError } from "../../lib/errors.ts";
import { limitedText, wholeNumber } from "../../lib/validation.ts";
import { requireRole } from "../auth/access-policy.ts";
import { timestamp } from "../system/clock.ts";
import type { Needs } from "../system/runtime.ts";

/** A couple reviews a vendor once for each completed booking. */
export class ReviewService {
  private readonly couple: Identity;
  private readonly deps: Needs<"reviews" | "bookings">;

  constructor(couple: Identity, deps: Needs<"reviews" | "bookings">) {
    requireRole(couple, "couple");
    this.couple = couple;
    this.deps = deps;
  }

  async listReviewedBookings(): Promise<string[]> {
    return (await this.deps.reviews.list()).filter((review) => review.coupleId === this.couple.id).map((review) => review.bookingId);
  }

  async add(bookingId: string, rating: number, comment: string): Promise<void> {
    const booking = await this.deps.bookings.getById(bookingId);
    if (!booking) throw new NotFoundError("booking");
    if (booking.coupleId !== this.couple.id) throw new AccessDeniedError();
    if (booking.status !== "completed") throw new ConflictError("You can review a vendor after the booking is completed.");
    if ((await this.listReviewedBookings()).includes(bookingId)) throw new ConflictError("You already reviewed this booking.");
    await this.deps.reviews.save({
      id: `review-${this.deps.createId()}`, vendorId: booking.vendorId, bookingId, coupleId: this.couple.id, coupleName: this.couple.name,
      rating: wholeNumber(rating, "Rating", 1, 5), comment: limitedText(comment, "Comment", 600), createdAt: timestamp(this.deps.clock),
    });
  }
}

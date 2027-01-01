import type { RefundTier } from "../../domain/vendor.ts";
import { daysBetween } from "../../lib/dates.ts";

/** Strategy: how much of the money paid goes back when a booking is cancelled. */
export interface RefundStrategy {
  getPercent(today: string, eventDate: string): number;
}

/** The vendor cancelled, so the couple gets everything back. */
export class FullRefund implements RefundStrategy {
  getPercent(): number { return 100; }
}

/** The couple cancelled, so the vendor's own tiers decide. */
export class TieredRefund implements RefundStrategy {
  private readonly tiers: RefundTier[];

  constructor(tiers: RefundTier[]) {
    this.tiers = [...tiers].sort((left, right) => right.daysBefore - left.daysBefore);
  }

  getPercent(today: string, eventDate: string): number {
    const days = daysBetween(today, eventDate);
    return this.tiers.find((tier) => days >= tier.daysBefore)?.refundPercent ?? 0;
  }
}

import type { PricingUnit } from "../../domain/vendor.ts";

export type PricingContext = { guests: number; hours: number };

/** Strategy: how many times a starting price is charged. */
export interface QuantityStrategy {
  readonly unit: PricingUnit;
  getQuantity(context: PricingContext): number;
}

class FlatRateStrategy implements QuantityStrategy {
  readonly unit = "per event" as const;
  getQuantity(): number { return 1; }
}

class PerGuestStrategy implements QuantityStrategy {
  readonly unit = "per guest" as const;
  getQuantity(context: PricingContext): number { return context.guests; }
}

class PerHourStrategy implements QuantityStrategy {
  readonly unit = "per hour" as const;
  getQuantity(context: PricingContext): number { return context.hours; }
}

/** A new pricing unit needs one new class and one entry here. */
export const quantityStrategies: readonly QuantityStrategy[] = [new FlatRateStrategy(), new PerGuestStrategy(), new PerHourStrategy()];

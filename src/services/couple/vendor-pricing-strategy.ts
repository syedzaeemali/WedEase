import type { PricingUnit, VendorService } from "../../features/vendor/model.ts";

export type PricingContext = { guestCount: number; hours: number };
export type ServiceQuote = { quantity: number; amount: number };

export interface VendorPricingStrategy {
  readonly unit: PricingUnit;
  getQuantity(context: PricingContext): number;
}

class FlatRateStrategy implements VendorPricingStrategy {
  readonly unit = "per event" as const;
  getQuantity(): number {
    return 1;
  }
}

class PerGuestStrategy implements VendorPricingStrategy {
  readonly unit = "per guest" as const;
  getQuantity(context: PricingContext): number {
    return context.guestCount;
  }
}

class PerHourStrategy implements VendorPricingStrategy {
  readonly unit = "per hour" as const;
  getQuantity(context: PricingContext): number {
    return context.hours;
  }
}

/** Strategy: a new pricing unit needs a new strategy class, not another branch in search or booking code. */
export class VendorPricingStrategyRegistry {
  private readonly strategies: Map<PricingUnit, VendorPricingStrategy>;

  constructor(strategies: VendorPricingStrategy[] = [
    new FlatRateStrategy(),
    new PerGuestStrategy(),
    new PerHourStrategy(),
  ]) {
    this.strategies = new Map(strategies.map((strategy) => [strategy.unit, strategy]));
  }

  quote(service: VendorService, context: PricingContext): ServiceQuote {
    const strategy = this.strategies.get(service.unit);
    if (!strategy) throw new Error(`No pricing rule is registered for ${service.unit}.`);
    const quantity = strategy.getQuantity(context);
    return { quantity, amount: service.startingPrice * quantity };
  }
}

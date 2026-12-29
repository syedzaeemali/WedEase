import type { Vendor, VendorPricingModel } from "../../features/couple/vendor-model";

export type VendorPricingContext = { guestCount: number; eventDate: string; };

export interface VendorPricingStrategy {
  readonly pricingModel: VendorPricingModel;
  calculateBase(vendor: Vendor, context: VendorPricingContext): number;
}

class FlatRateStrategy implements VendorPricingStrategy {
  readonly pricingModel = "flat" as const;
  calculateBase(vendor: Vendor): number {
    return vendor.basePrice;
  }
}

class PerGuestStrategy implements VendorPricingStrategy {
  readonly pricingModel = "perGuest" as const;
  calculateBase(vendor: Vendor, context: VendorPricingContext): number {
    return vendor.basePrice * context.guestCount;
  }
}

class PerHourStrategy implements VendorPricingStrategy {
  readonly pricingModel = "perHour" as const;
  calculateBase(vendor: Vendor): number {
    return vendor.basePrice * vendor.minimumHours;
  }
}

export class VendorPricingStrategyRegistry {
  private readonly strategies: Map<VendorPricingModel, VendorPricingStrategy>;

  constructor(strategies: VendorPricingStrategy[] = [
    new FlatRateStrategy(),
    new PerGuestStrategy(),
    new PerHourStrategy(),
  ]) {
    this.strategies = new Map(strategies.map((strategy) => [strategy.pricingModel, strategy]));
  }

  estimate(vendor: Vendor, context: VendorPricingContext): { amount: number; hasPeakSurcharge: boolean } {
    const strategy = this.strategies.get(vendor.pricingModel);
    if (!strategy) throw new Error(`No pricing rule is registered for ${vendor.pricingModel}.`);
    const base = strategy.calculateBase(vendor, context);
    const hasPeakSurcharge = vendor.peakDates.includes(context.eventDate);
    const amount = hasPeakSurcharge
      ? Math.round(base * (1 + vendor.peakSeasonSurchargePercent / 100))
      : base;
    return { amount, hasPeakSurcharge };
  }
}

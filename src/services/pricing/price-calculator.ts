import type { PriceLine } from "../../domain/booking.ts";
import type { PricingPackage, VendorService, VendorTerms } from "../../domain/vendor.ts";
import { BasePrice, ExtraCharge, PercentChange, type Price } from "./price.ts";
import { quantityStrategies, type PricingContext, type QuantityStrategy } from "./quantity-strategy.ts";

export type Estimate = { quantity: number; lines: PriceLine[]; total: number };
type Rates = Pick<VendorTerms, "peakMonths" | "peakSurchargePercent" | "taxPercent">;

/**
 * The only place a price is worked out. Search, booking, bundles and quotations all call it.
 * Order: base by pricing type, plus extras, plus peak surcharge, minus discount, plus tax.
 */
export class PriceCalculator {
  private readonly strategies: Map<string, QuantityStrategy>;

  constructor(strategies: readonly QuantityStrategy[] = quantityStrategies) {
    this.strategies = new Map(strategies.map((strategy) => [strategy.unit, strategy]));
  }

  quantityFor(service: VendorService, context: PricingContext): number {
    const strategy = this.strategies.get(service.unit);
    if (!strategy) throw new Error(`No pricing rule is registered for ${service.unit}.`);
    return strategy.getQuantity(context);
  }

  estimate(service: VendorService, selectedPackage: PricingPackage | null, rates: Rates, date: string, context: PricingContext, discountPercent = 0): Estimate {
    const quantity = selectedPackage ? 1 : this.quantityFor(service, context);
    const base = selectedPackage ? selectedPackage.price : service.startingPrice * quantity;
    const label = selectedPackage ? `${service.name}: ${selectedPackage.name}` : quantity === 1 ? service.name : `${service.name} × ${quantity}`;
    return { quantity, ...this.build(label, base, [], rates, date, discountPercent) };
  }

  build(label: string, base: number, extras: PriceLine[], rates: Rates, date: string, discountPercent: number): Omit<Estimate, "quantity"> {
    let price: Price = new BasePrice(label, base);
    for (const extra of extras) price = new ExtraCharge(price, extra);
    if (rates.peakSurchargePercent > 0 && rates.peakMonths.includes(Number(date.slice(5, 7)))) {
      price = new PercentChange(price, "Peak-season surcharge", rates.peakSurchargePercent);
    }
    if (discountPercent > 0) price = new PercentChange(price, "Discount", -discountPercent);
    if (rates.taxPercent > 0) price = new PercentChange(price, "Tax", rates.taxPercent);
    return { lines: price.lines(), total: price.total() };
  }
}

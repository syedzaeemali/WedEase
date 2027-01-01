import type { PriceLine } from "../../domain/booking.ts";

/** Decorator: every price can list its lines and give its total, whether it is plain or wrapped. */
export interface Price {
  lines(): PriceLine[];
  total(): number;
}

export class BasePrice implements Price {
  private readonly label: string;
  private readonly amount: number;

  constructor(label: string, amount: number) {
    this.label = label;
    this.amount = amount;
  }

  lines(): PriceLine[] { return [{ label: this.label, amount: this.amount }]; }
  total(): number { return this.amount; }
}

abstract class PriceDecorator implements Price {
  protected readonly inner: Price;

  constructor(inner: Price) {
    this.inner = inner;
  }

  protected abstract extra(): PriceLine;

  lines(): PriceLine[] { return [...this.inner.lines(), this.extra()]; }
  total(): number { return this.inner.total() + this.extra().amount; }
}

export class ExtraCharge extends PriceDecorator {
  private readonly line: PriceLine;
  constructor(inner: Price, line: PriceLine) { super(inner); this.line = line; }
  protected extra(): PriceLine { return this.line; }
}

/** Adds or removes a share of everything wrapped so far, so the wrapping order matters. */
export class PercentChange extends PriceDecorator {
  private readonly label: string;
  private readonly percent: number;
  constructor(inner: Price, label: string, percent: number) { super(inner); this.label = label; this.percent = percent; }
  protected extra(): PriceLine {
    return { label: `${this.label} (${Math.abs(this.percent)}%)`, amount: Math.round((this.inner.total() * this.percent) / 100) };
  }
}

import { localToday } from "../../lib/dates.ts";

/** Services ask the clock for the time and never call `new Date()` themselves. */
export interface Clock {
  now(): Date;
}

export const today = (clock: Clock) => localToday(clock.now());
export const timestamp = (clock: Clock) => clock.now().toISOString();

export interface ClockStorage {
  load(): number;
  save(offsetDays: number): void;
}

/** Real time plus a saved number of days, so a demo can jump to a deadline and survive a reload. */
export class DemoClock implements Clock {
  private readonly storage: ClockStorage;
  private readonly realNow: () => Date;

  constructor(storage: ClockStorage, realNow: () => Date = () => new Date()) {
    this.storage = storage;
    this.realNow = realNow;
  }

  now(): Date {
    const date = this.realNow();
    date.setDate(date.getDate() + this.storage.load());
    return date;
  }

  get offsetDays(): number {
    return this.storage.load();
  }

  advance(days: number): void {
    this.storage.save(this.storage.load() + days);
  }

  reset(): void {
    this.storage.save(0);
  }
}

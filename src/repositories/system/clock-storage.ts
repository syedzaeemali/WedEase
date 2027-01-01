import type { ClockStorage } from "../../services/system/clock.ts";
import { ChangeNotifier } from "../shared/change-notifier.ts";
import type { ChangeSource } from "../shared/collection-repository.ts";

const CLOCK_KEY = "wedease.v2.clock";

/** Keeps the demo clock in localStorage, so it survives a reload and moves in every open tab. */
export class BrowserClockStorage implements ClockStorage, ChangeSource {
  private readonly notifier = new ChangeNotifier();

  load(): number {
    const days = Number(window.localStorage.getItem(CLOCK_KEY));
    return Number.isInteger(days) ? days : 0;
  }

  save(offsetDays: number): void {
    window.localStorage.setItem(CLOCK_KEY, String(offsetDays));
    this.notifier.notify();
  }

  subscribe(listener: () => void): () => void {
    const onStorage = (event: StorageEvent) => { if (event.key === CLOCK_KEY || event.key === null) listener(); };
    const unsubscribe = this.notifier.subscribe(listener);
    window.addEventListener("storage", onStorage);
    return () => { unsubscribe(); window.removeEventListener("storage", onStorage); };
  }
}

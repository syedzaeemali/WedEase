"use client";

import { useSyncExternalStore } from "react";
import { clockStorage } from "../composition/repositories";
import { clock } from "../composition/services";
import { today } from "../services/system/clock";

/** Today on the demo clock. It changes on every screen as soon as the clock moves. */
export function useToday(): string {
  return useSyncExternalStore((listener) => clockStorage.subscribe(listener), () => today(clock), () => "");
}

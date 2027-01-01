import type { Repositories } from "../../repositories/ports.ts";
import type { EventBus } from "../events/event-bus.ts";
import type { Clock } from "./clock.ts";

/** What every service needs besides data. Tests pass a fixed clock and predictable IDs. */
export type Runtime = { clock: Clock; bus: EventBus; createId: () => string };

/** A service names exactly the collections it uses: `Needs<"bookings" | "vendors">`. */
export type Needs<K extends keyof Repositories> = Pick<Repositories, K> & Runtime;

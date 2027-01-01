import { ConflictError } from "../lib/errors.ts";

/**
 * A transition table for short lifecycles whose states differ only in which state comes next.
 * Bookings use State classes instead, because their states also carry their own rules.
 */
export type Lifecycle<S extends string> = Readonly<Record<S, readonly S[]>>;

export function canMove<S extends string>(lifecycle: Lifecycle<S>, from: S, to: S): boolean {
  return lifecycle[from].includes(to);
}

export function move<S extends string>(lifecycle: Lifecycle<S>, label: string, from: S, to: S): S {
  if (!canMove(lifecycle, from, to)) throw new ConflictError(`A ${label} cannot change from "${from}" to "${to}".`);
  return to;
}

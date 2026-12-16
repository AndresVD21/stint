// HANDS-ON E1 — contract only. The user implements this (docs/exercises/README.md).
// Agents: do not implement, test or hint the solution here.
import { notImplemented } from '../internal/not-implemented';
import type { RoundingRule } from '../models/settings';
import type { Cents, Seconds } from '../models/primitives';

export interface BillableAmountInput {
  /** Raw duration of one entry, whole seconds, >= 0. */
  readonly seconds: Seconds;
  /** Hourly rate in cents, integer >= 0. */
  readonly rateCents: Cents;
  readonly rounding: RoundingRule;
}

/**
 * Amount for one entry, in cents (ADR 0004):
 *
 * 1. `billed = roundDuration(seconds, rounding)`
 * 2. `amount = billed * rateCents / 3600`, rounded to a whole cent,
 *    **half up** (0.5 cent becomes 1 cent).
 *
 * - Integer arithmetic only: the result must be exact for every input where
 *   `billed * rateCents <= Number.MAX_SAFE_INTEGER`.
 * - Throws `RangeError` if `seconds` or `rateCents` is negative or not a safe
 *   integer, or if `billed * rateCents` is above `Number.MAX_SAFE_INTEGER`.
 * - Does not look at the `billable` flag: callers pass billable entries only.
 *   Totals are sums of per-entry amounts.
 */
export function billableAmount(input: BillableAmountInput): Cents {
  return notImplemented(input);
}

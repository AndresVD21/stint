import type { RoundingRule } from '../models/settings';
import type { Cents, Seconds } from '../models/primitives';
import { roundDuration } from './round-duration';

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
  const { seconds, rateCents, rounding } = input;
  if (!Number.isSafeInteger(rateCents) || rateCents < 0) {
    throw new RangeError(
      `rateCents must be a non-negative safe integer, got ${rateCents}`,
    );
  }
  const timeBilled = roundDuration(seconds, rounding); // seconds (also validates `seconds`)
  const instantAmount = timeBilled * rateCents; // cent-seconds per hour, exact integer
  if (instantAmount > Number.MAX_SAFE_INTEGER) {
    throw new RangeError(
      `billed seconds x rate is above Number.MAX_SAFE_INTEGER: ${timeBilled} x ${rateCents}`,
    );
  }
  const wholeCents = Math.floor(instantAmount / 3600); // cents, fraction dropped
  const leftover = instantAmount % 3600; // cent-seconds into the next cent, 0..3599
  if (leftover * 2 >= 3600) {
    return wholeCents + 1;
  }
  return wholeCents;
}

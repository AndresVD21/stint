import type { RoundingRule } from '../models/settings';
import type { Seconds } from '../models/primitives';

/**
 * Rounds a billed duration according to the rounding setting (ADR 0004).
 *
 * - `'none'`: returns `seconds` unchanged.
 * - `6 | 15 | 30`: rounds **up** to the next multiple of that many minutes.
 *   A value that is already a multiple stays as it is. `0` stays `0`.
 * - Throws `RangeError` if `seconds` is negative or not a safe integer.
 *
 * Used for billing only; raw tracked time is never changed.
 */
export function roundDuration(seconds: Seconds, rule: RoundingRule): Seconds {
  if (!Number.isSafeInteger(seconds) || seconds < 0) {
    throw new RangeError('Number not valid');
  }

  if (rule === 'none') {
    return seconds;
  }

  if (seconds === 0) {
    return 0;
  }

  const stepLength = rule * 60;
  const leftover = Math.ceil(seconds / stepLength);
  return stepLength * leftover;
}

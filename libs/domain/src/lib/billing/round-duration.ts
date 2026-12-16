// HANDS-ON E1 — contract only. The user implements this (docs/exercises/README.md).
// Agents: do not implement, test or hint the solution here.
import { notImplemented } from '../internal/not-implemented';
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
  return notImplemented(seconds, rule);
}

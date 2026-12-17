import type { TimeEntry } from '../models/time-entry';
import type { IsoUtc, Seconds } from '../models/primitives';
import { toEpochSeconds } from './instant';

/**
 * Length of an entry in whole seconds: `toEpochSeconds(end ?? now) - toEpochSeconds(start)`,
 * clamped at 0 (an end before the start, or a running entry with `now` before
 * its start, yields 0). `now` is only read for running entries.
 */
export function durationOf(
  entry: Pick<TimeEntry, 'start' | 'end'>,
  now: IsoUtc,
): Seconds {
  const start = toEpochSeconds(entry.start);
  const end = toEpochSeconds(entry.end ?? now);
  return Math.max(0, end - start);
}

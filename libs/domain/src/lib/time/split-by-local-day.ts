import type { TimeEntry } from '../models/time-entry';
import type {
  IsoUtc,
  LocalDate,
  Seconds,
  TimeZone,
} from '../models/primitives';
import { fromEpochSeconds, toEpochSeconds } from './instant';
import { addDays, localDateOf, startOfLocalDay } from './local-date';

/** The part of an entry that falls on one local day. */
export interface DaySlice {
  readonly day: LocalDate;
  readonly start: IsoUtc;
  readonly end: IsoUtc;
  readonly seconds: Seconds;
}

/**
 * Splits `[start, end ?? now)` at local midnights in `timeZone`.
 * - Slices are in day order and cover the entry exactly:
 *   the sum of `seconds` equals `durationOf(entry, now)`.
 * - Only non-empty slices are returned, so an entry ending exactly at
 *   midnight has no slice on the next day.
 * - A zero-length entry (or end before start) returns one slice with
 *   `seconds: 0` on the local day of `start`.
 * - Days are 23 or 25 hours long across DST changes; no fixed 86 400.
 * Throws `RangeError` for an invalid zone.
 */
export function splitByLocalDay(
  entry: Pick<TimeEntry, 'start' | 'end'>,
  timeZone: TimeZone,
  now: IsoUtc,
): DaySlice[] {
  const start = toEpochSeconds(entry.start);
  const end = toEpochSeconds(entry.end ?? now);
  const startIso = fromEpochSeconds(start);
  let day = localDateOf(startIso, timeZone);

  if (end <= start) {
    return [{ day, start: startIso, end: startIso, seconds: 0 }];
  }

  const slices: DaySlice[] = [];
  let cursor = start;
  while (cursor < end) {
    const nextDay = addDays(day, 1);
    const sliceEnd = Math.min(
      end,
      toEpochSeconds(startOfLocalDay(nextDay, timeZone)),
    );
    // A calendar day skipped by the zone (e.g. Samoa 2011-12-30) has no slice.
    if (sliceEnd > cursor) {
      slices.push({
        day,
        start: fromEpochSeconds(cursor),
        end: fromEpochSeconds(sliceEnd),
        seconds: sliceEnd - cursor,
      });
      cursor = sliceEnd;
    }
    day = nextDay;
  }
  return slices;
}

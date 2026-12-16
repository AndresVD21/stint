import {
  assertTimeZone,
  offsetSeconds,
  wallSeconds,
} from '../internal/time-zone';
import type { IsoUtc, LocalDate, TimeZone } from '../models/primitives';
import { fromEpochSeconds, toEpochSeconds } from './instant';

const SECONDS_PER_DAY = 86_400;
const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Days since 1970-01-01 for a valid `YYYY-MM-DD`, or `null` if it is not a real date. */
function epochDayOrNull(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = LOCAL_DATE.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  const valid =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return valid ? date.getTime() / 1000 / SECONDS_PER_DAY : null;
}

/** Days since 1970-01-01. Throws `RangeError` for an invalid local date. */
function epochDay(day: LocalDate): number {
  const result = epochDayOrNull(day);
  if (result === null) {
    throw new RangeError(`Invalid local date: ${String(day)}`);
  }
  return result;
}

/** `YYYY-MM-DD` for days since 1970-01-01 (years 0000-9999 only). */
function fromEpochDay(days: number): LocalDate {
  const iso = new Date(days * SECONDS_PER_DAY * 1000).toISOString();
  if (!LOCAL_DATE.test(iso.slice(0, 10))) {
    throw new RangeError(`Local date out of range: ${iso}`);
  }
  return iso.slice(0, 10);
}

/** The local date of whole epoch seconds in `timeZone`. */
function localDateOfEpoch(seconds: number, timeZone: TimeZone): LocalDate {
  return fromEpochDay(
    Math.floor(wallSeconds(seconds, timeZone) / SECONDS_PER_DAY),
  );
}

/**
 * The local calendar day of `instant` in `timeZone` (via `Intl.DateTimeFormat`).
 * Throws `RangeError` for an invalid zone or instant.
 */
export function localDateOf(instant: IsoUtc, timeZone: TimeZone): LocalDate {
  assertTimeZone(timeZone);
  return localDateOfEpoch(toEpochSeconds(instant), timeZone);
}

/**
 * The first instant of `day` in `timeZone`: the earliest whole second whose
 * local date is `day`. Usually local 00:00; where midnight does not exist
 * (DST jump at 00:00, e.g. `America/Santiago`) it is the first existing time.
 * Throws `RangeError` for an invalid day or zone.
 */
export function startOfLocalDay(day: LocalDate, timeZone: TimeZone): IsoUtc {
  assertTimeZone(timeZone);
  // Local midnight as a wall-clock number of seconds.
  const midnight = epochDay(day) * SECONDS_PER_DAY;

  // Offsets in force around that midnight. Real offsets are within +-14 h, so
  // any instant whose wall time is `midnight` lies within a day of it.
  const offsets = [
    ...new Set(
      [-SECONDS_PER_DAY, 0, SECONDS_PER_DAY].map((delta) =>
        offsetSeconds(midnight + delta, timeZone),
      ),
    ),
  ];

  // Instants where the wall clock reads exactly local midnight.
  const exact = offsets
    .map((offset) => midnight - offset)
    .filter((instant) => wallSeconds(instant, timeZone) === midnight);
  if (exact.length > 0) {
    return fromEpochSeconds(Math.min(...exact));
  }

  // Midnight was skipped by a transition: the day starts at the first second
  // whose wall time is past midnight. Search between the candidate instants.
  const candidates = offsets.map((offset) => midnight - offset);
  let low = Math.min(...candidates);
  let high = Math.max(...candidates);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (wallSeconds(mid, timeZone) >= midnight) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return fromEpochSeconds(low);
}

/** Calendar arithmetic on `YYYY-MM-DD` (no zone involved). `days` may be negative. */
export function addDays(day: LocalDate, days: number): LocalDate {
  if (!Number.isSafeInteger(days)) {
    throw new RangeError(`Day count must be an integer: ${days}`);
  }
  return fromEpochDay(epochDay(day) + days);
}

/** Day of week of a local date: 0 = Sunday ... 6 = Saturday. */
export function dayOfWeek(day: LocalDate): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  // 1970-01-01 was a Thursday (4).
  return ((((epochDay(day) + 4) % 7) + 7) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

/** True for a real calendar date in `YYYY-MM-DD` form (`2026-02-30` is false). */
export function isLocalDate(value: string): value is LocalDate {
  return epochDayOrNull(value) !== null;
}

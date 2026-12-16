import type { DateRange } from '../ranges/date-range';
import {
  customRange,
  startOfNextMonth,
  startOfWeek,
} from '../ranges/date-range';
import type { Settings } from '../models/settings';
import type { TimeEntry } from '../models/time-entry';
import type { IsoUtc, LocalDate, Seconds } from '../models/primitives';
import { addDays } from './local-date';
import { splitByLocalDay } from './split-by-local-day';

export type Granularity = 'day' | 'week' | 'month';

/** Totals for one period, clipped to the requested range. */
export interface Bucket {
  /** First local day of the period inside the range. */
  readonly from: LocalDate;
  /** Last local day of the period inside the range (inclusive). */
  readonly to: LocalDate;
  readonly seconds: Seconds;
  /** Part of `seconds` from entries with `billable: true`. */
  readonly billableSeconds: Seconds;
}

/** First day of the period after the one containing `day`. */
function nextPeriodStart(
  day: LocalDate,
  granularity: Granularity,
  settings: Pick<Settings, 'weekStartsOn'>,
): LocalDate {
  switch (granularity) {
    case 'day':
      return addDays(day, 1);
    case 'week':
      return addDays(startOfWeek(day, settings.weekStartsOn), 7);
    case 'month':
      return startOfNextMonth(day);
    default:
      throw new RangeError(`Unknown granularity: ${String(granularity)}`);
  }
}

/** Periods overlapping `range`, clipped to it, in order. */
function periods(
  range: DateRange,
  granularity: Granularity,
  settings: Pick<Settings, 'weekStartsOn'>,
): DateRange[] {
  const result: DateRange[] = [];
  let from = range.from;
  while (from <= range.to) {
    const next = nextPeriodStart(from, granularity, settings);
    const last = addDays(next, -1);
    result.push({ from, to: last < range.to ? last : range.to });
    from = next;
  }
  return result;
}

/**
 * Sums entry time per day / week / calendar month over `range`.
 * - Uses `splitByLocalDay(entry, settings.timezone, now)`; only slices whose
 *   day is inside `range` count, so entries crossing midnight or the range
 *   edges are split, never counted twice.
 * - Weeks start on `settings.weekStartsOn`; months are calendar months.
 * - Returns every period overlapping `range` in order, including empty ones
 *   (`seconds: 0`), with `from`/`to` clipped to `range`.
 * - Running entries count up to `now`. Raw time only: no rounding.
 * Throws `RangeError` if `range.from > range.to`.
 */
export function bucket(
  entries: readonly TimeEntry[],
  granularity: Granularity,
  range: DateRange,
  now: IsoUtc,
  settings: Pick<Settings, 'timezone' | 'weekStartsOn'>,
): Bucket[] {
  const { from, to } = customRange(range.from, range.to);
  const spans = periods({ from, to }, granularity, settings);
  const seconds = spans.map(() => 0);
  const billableSeconds = spans.map(() => 0);

  for (const entry of entries) {
    for (const slice of splitByLocalDay(entry, settings.timezone, now)) {
      if (slice.day < from || slice.day > to) continue;
      // Periods are few and ordered; `LocalDate` strings compare as dates.
      const index = spans.findIndex((span) => slice.day <= span.to);
      seconds[index] += slice.seconds;
      if (entry.billable) billableSeconds[index] += slice.seconds;
    }
  }

  return spans.map((span, i) => ({
    from: span.from,
    to: span.to,
    seconds: seconds[i],
    billableSeconds: billableSeconds[i],
  }));
}

import type { Settings, WeekStartsOn } from '../models/settings';
import type { IsoUtc, LocalDate, TimeZone } from '../models/primitives';
import {
  addDays,
  dayOfWeek,
  isLocalDate,
  localDateOf,
  startOfLocalDay,
} from '../time/local-date';

/** A span of local days, both ends inclusive. Invariant: `from <= to`. */
export interface DateRange {
  readonly from: LocalDate;
  readonly to: LocalDate;
}

export type RangePreset =
  'today' | 'thisWeek' | 'lastWeek' | 'thisMonth' | 'lastMonth';

/** First day of the week containing `day`. Internal: also used by `bucket`. */
export function startOfWeek(
  day: LocalDate,
  weekStartsOn: WeekStartsOn,
): LocalDate {
  return addDays(day, -((dayOfWeek(day) - weekStartsOn + 7) % 7));
}

/** First day of the calendar month containing `day`. Internal: also used by `bucket`. */
export function startOfMonth(day: LocalDate): LocalDate {
  return `${day.slice(0, 8)}01`;
}

/** First day of the next calendar month. Internal: also used by `bucket`. */
export function startOfNextMonth(day: LocalDate): LocalDate {
  // Day 1 + 31 days always lands in the next month (months have 28-31 days).
  return startOfMonth(addDays(startOfMonth(day), 31));
}

/**
 * The range for a preset, relative to the local day of `now` in `settings.timezone`.
 * - `today`: that day.
 * - `thisWeek` / `lastWeek`: the full 7-day week (start on `settings.weekStartsOn`)
 *   containing that day / the one before. Includes future days of this week.
 * - `thisMonth` / `lastMonth`: the full calendar month / the one before
 *   (January -> previous December).
 */
export function presetRange(
  preset: RangePreset,
  now: IsoUtc,
  settings: Pick<Settings, 'timezone' | 'weekStartsOn'>,
): DateRange {
  const today = localDateOf(now, settings.timezone);
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'thisWeek': {
      const from = startOfWeek(today, settings.weekStartsOn);
      return { from, to: addDays(from, 6) };
    }
    case 'lastWeek': {
      const from = addDays(startOfWeek(today, settings.weekStartsOn), -7);
      return { from, to: addDays(from, 6) };
    }
    case 'thisMonth':
      return {
        from: startOfMonth(today),
        to: addDays(startOfNextMonth(today), -1),
      };
    case 'lastMonth': {
      const to = addDays(startOfMonth(today), -1);
      return { from: startOfMonth(to), to };
    }
    default:
      throw new RangeError(`Unknown range preset: ${String(preset)}`);
  }
}

/**
 * A custom range. Throws `RangeError` if either end is not a valid
 * `YYYY-MM-DD` date or `from > to`. `from === to` is a one-day range.
 */
export function customRange(from: LocalDate, to: LocalDate): DateRange {
  if (!isLocalDate(from) || !isLocalDate(to)) {
    throw new RangeError(`Invalid date range: ${String(from)}..${String(to)}`);
  }
  if (from > to) {
    throw new RangeError(`Date range ends before it starts: ${from}..${to}`);
  }
  return { from, to };
}

/**
 * The half-open instant interval `[start, end)` covering `range` in `timeZone`:
 * `start = startOfLocalDay(from)`, `end = startOfLocalDay(to + 1 day)`.
 * Use it to query entries that overlap the range.
 */
export function rangeBounds(
  range: DateRange,
  timeZone: TimeZone,
): { readonly start: IsoUtc; readonly end: IsoUtc } {
  const { from, to } = customRange(range.from, range.to);
  return {
    start: startOfLocalDay(from, timeZone),
    end: startOfLocalDay(addDays(to, 1), timeZone),
  };
}

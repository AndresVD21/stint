import type { TimeZone } from '../models/primitives';

/**
 * Internal `Intl` helpers for IANA zones (ADR 0002: no date library).
 * Not exported from the public API.
 */

const formatters = new Map<TimeZone, Intl.DateTimeFormat>();

/** A cached formatter for `timeZone`. Throws `RangeError` for an invalid zone. */
function formatterFor(timeZone: TimeZone): Intl.DateTimeFormat {
  if (typeof timeZone !== 'string' || timeZone.trim() === '') {
    throw new RangeError(`Invalid time zone: ${String(timeZone)}`);
  }
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    // Throws RangeError for an unknown zone.
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      calendar: 'gregory',
      numberingSystem: 'latn',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** Throws `RangeError` unless `timeZone` is a zone `Intl` knows. */
export function assertTimeZone(timeZone: TimeZone): void {
  formatterFor(timeZone);
}

/**
 * The local wall-clock time of `epochSeconds` in `timeZone`, expressed as
 * seconds since 1970-01-01T00:00 of the same wall clock. The zone's UTC
 * offset at that instant is `wallSeconds(...) - epochSeconds`.
 */
export function wallSeconds(epochSeconds: number, timeZone: TimeZone): number {
  const parts = formatterFor(timeZone).formatToParts(
    new Date(epochSeconds * 1000),
  );
  const field = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((p) => p.type === type);
    return part ? Number(part.value) : 0;
  };
  const era = parts.find((p) => p.type === 'era')?.value ?? 'AD';
  const year = era.startsWith('B') ? 1 - field('year') : field('year');
  const date = new Date(0);
  date.setUTCFullYear(year, field('month') - 1, field('day'));
  // Some engines print midnight as hour 24 even with h23.
  date.setUTCHours(field('hour') % 24, field('minute'), field('second'));
  return date.getTime() / 1000;
}

/** UTC offset of `timeZone` at `epochSeconds`, in seconds (east positive). */
export function offsetSeconds(
  epochSeconds: number,
  timeZone: TimeZone,
): number {
  return wallSeconds(epochSeconds, timeZone) - epochSeconds;
}

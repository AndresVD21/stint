import {
  addDays,
  durationOf,
  localDateOf,
  type IsoUtc,
  type LocalDate,
  type TimeEntry,
  type TimeZone,
} from '@tt/domain';

/** `14:32` in the settings' time zone. */
export function timeOfDay(instant: IsoUtc, timezone: TimeZone): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(Date.parse(instant));
}

/** `yesterday` or `20 Dec`; `null` for today. */
export function earlierDay(
  instant: IsoUtc,
  timezone: TimeZone,
  today: LocalDate,
): string | null {
  const day = localDateOf(instant, timezone);
  if (day >= today) {
    return null;
  }
  if (day === addDays(today, -1)) {
    return 'yesterday';
  }
  // Only the month from Intl: `en-GB` would print `Sept`, `en-US` the month first.
  const month = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    month: 'short',
  }).format(Date.parse(instant));
  return `${Number(day.slice(8))} ${month}`;
}

/** Whole minutes between two instants, rounded down. */
export function minutesBetween(start: IsoUtc, end: IsoUtc): number {
  return Math.floor(durationOf({ start, end }, end) / 60);
}

/** `47 min`, `2 h 5 min`, `2 h`. */
export function minutesText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** The part of an entry that falls on today: `09:05–10:47`, `14:02–now`. */
export function rangeText(
  entry: Pick<TimeEntry, 'start' | 'end'>,
  timezone: TimeZone,
  today: LocalDate,
): string {
  const start = earlierDay(entry.start, timezone, today)
    ? '00:00'
    : timeOfDay(entry.start, timezone);
  return `${start}–${entry.end === null ? 'now' : timeOfDay(entry.end, timezone)}`;
}

import { notImplemented } from '../internal/not-implemented';
import type { IsoUtc } from '../models/primitives';
import type { TimeEntry } from '../models/time-entry';

/**
 * "Keep going" (ADR 0008): runs an idle-stopped entry again, as if it had never
 * stopped. Returns it with `end: null` and `lastActiveAt = now` (whole seconds),
 * without `stopReason` and `rateCentsSnapshot`; the rest is unchanged.
 * The caller makes sure nothing else is running.
 * Throws `Error` if the entry is running or its `stopReason` is not
 * idle/locked/sleep/closed.
 */
export function reopenEntry(entry: TimeEntry, now: IsoUtc): TimeEntry {
  return notImplemented(entry, now);
}

/**
 * The latest end `keepIdleTime` may give `stopped` without counting time twice:
 * `until`, or the first moment after `stopped.end` that another entry covers,
 * if that is earlier. A running entry covers everything from its start.
 * Entries that end at or before `stopped.end`, and `stopped` itself (by ID),
 * are ignored. Whole seconds.
 * Returns `null` if the result is not after `stopped.end`.
 * Throws `Error` if `stopped` is running.
 */
export function keepableUntil(
  stopped: TimeEntry,
  others: readonly TimeEntry[],
  until: IsoUtc,
): IsoUtc | null {
  return notImplemented(stopped, others, until);
}

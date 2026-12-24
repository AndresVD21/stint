import { normalizeInstant } from '../internal/validate';
import type { IsoUtc } from '../models/primitives';
import type { TimeEntry } from '../models/time-entry';
import { fromEpochSeconds, toEpochSeconds } from '../time/instant';
import { assertIdleStopped } from './idle';

/**
 * "Keep going" (ADR 0008): runs an idle-stopped entry again, as if it had never
 * stopped. Returns it with `end: null` and `lastActiveAt = now` (whole seconds),
 * without `stopReason` and `rateCentsSnapshot`; the rest is unchanged.
 * The caller makes sure nothing else is running.
 * Throws `Error` if the entry is running or its `stopReason` is not
 * idle/locked/sleep/closed.
 */
export function reopenEntry(entry: TimeEntry, now: IsoUtc): TimeEntry {
  assertIdleStopped(entry);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- left out of the result
  const { stopReason, rateCentsSnapshot, ...rest } = entry;
  return { ...rest, end: null, lastActiveAt: normalizeInstant(now) };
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
  if (stopped.end === null) {
    throw new Error(`Entry ${stopped.id} is still running`);
  }
  const stoppedEnd = toEpochSeconds(stopped.end);
  let latest = toEpochSeconds(until);

  for (const other of others) {
    if (other.id === stopped.id) continue;
    const start = toEpochSeconds(other.start);
    const end = other.end === null ? Infinity : toEpochSeconds(other.end);
    // Ended before the away time, or zero length: covers nothing after the stop.
    if (end <= stoppedEnd || end <= start) continue;
    latest = Math.min(latest, start);
  }

  return latest > stoppedEnd ? fromEpochSeconds(latest) : null;
}

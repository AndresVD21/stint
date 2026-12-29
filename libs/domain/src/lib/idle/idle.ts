import type { Project } from '../models/project';
import type { IdleAction, Settings } from '../models/settings';
import type {
  IdleStopReason,
  StopReason,
  TimeEntry,
} from '../models/time-entry';
import type { IsoUtc, Seconds } from '../models/primitives';
import { fromEpochSeconds, toEpochSeconds } from '../time/instant';
import { stopEntry } from '../timer/timer';

const IDLE_STOP_REASONS: readonly StopReason[] = [
  'idle',
  'locked',
  'sleep',
  'closed',
] satisfies readonly IdleStopReason[];

function isIdleStopReason(
  reason: StopReason | undefined,
): reason is IdleStopReason {
  return reason !== undefined && IDLE_STOP_REASONS.includes(reason);
}

/** Throws `Error` if `entry` is running or was not stopped by idle detection. Internal: also used by `reopenEntry`. */
export function assertIdleStopped(
  entry: TimeEntry,
): asserts entry is TimeEntry & {
  readonly end: IsoUtc;
  readonly stopReason: IdleStopReason;
} {
  if (entry.end === null) {
    throw new Error(`Entry ${entry.id} is still running`);
  }
  if (!isIdleStopReason(entry.stopReason)) {
    throw new Error(
      `Entry ${entry.id} was not stopped by idle detection (${String(entry.stopReason)})`,
    );
  }
}

/**
 * What the ActivityMonitor (data-access, Phase 2) observed. See ADR 0005.
 * - `idle`: IdleDetector reports no OS input for `idleThresholdMinutes`.
 * - `locked`: IdleDetector reports the screen locked. `userIdle` is the
 *   detector's user state at that moment.
 * - `sleep`: the 1-second heartbeat jumped forward; `lastTickAt` is the last
 *   tick before the gap.
 * - `closed`: on app start, a running entry was found (browser was closed or crashed).
 */
export type IdleSignal =
  | { readonly type: 'idle' }
  | { readonly type: 'locked'; readonly userIdle: boolean }
  | { readonly type: 'sleep'; readonly lastTickAt: IsoUtc }
  | { readonly type: 'closed' };

export interface IdleResolution {
  /** The entry ended at the last moment of activity, via `stopEntry` (rate snapshotted). */
  readonly entry: TimeEntry;
  /** `now - entry.end`, whole seconds: the time NOT counted (for the banner). */
  readonly awaySeconds: Seconds;
  /**
   * Copied from `settings.idleAction`. Persist `entry` at once in both modes
   * (ADR 0008); `action` only selects the choices the banner offers. `'ask'`
   * adds "Keep going" (`reopenEntry`).
   */
  readonly action: IdleAction;
}

/**
 * Decides whether a signal ends the running entry, and where (ADR 0005).
 * `threshold = settings.idleThresholdMinutes * 60`. Candidate end:
 * - `idle`: `now - threshold`; reason `'idle'`.
 * - `locked`: `userIdle ? now - threshold : now`; reason `'locked'`. Always stops.
 * - `sleep`: `signal.lastTickAt`; reason `'sleep'`. Stops only if `now - lastTickAt >= threshold`.
 * - `closed`: `entry.lastActiveAt ?? entry.start`; reason `'closed'`. Stops only if
 *   `now - candidate >= threshold`.
 * The end is clamped to `[entry.start, now]` (idle that began before the
 * entry started gives a zero-length entry).
 * Returns `null` when the signal does not stop the entry (below threshold) or
 * the entry is not running. `project` is the entry's project, for the rate snapshot.
 */
export function resolveIdle(
  entry: TimeEntry,
  signal: IdleSignal,
  now: IsoUtc,
  settings: Pick<
    Settings,
    'idleThresholdMinutes' | 'idleAction' | 'defaultRateCents' | 'currency'
  >,
  project?: Pick<Project, 'id' | 'hourlyRateCents' | 'currency'>,
): IdleResolution | null {
  if (entry.end !== null) return null;

  const minutes = settings.idleThresholdMinutes;
  if (!Number.isSafeInteger(minutes) || minutes <= 0) {
    throw new RangeError(`Invalid idleThresholdMinutes: ${minutes}`);
  }
  const threshold = minutes * 60;
  const nowSeconds = toEpochSeconds(now);

  let candidate: number;
  switch (signal.type) {
    case 'idle':
      candidate = nowSeconds - threshold;
      break;
    case 'locked':
      candidate = signal.userIdle ? nowSeconds - threshold : nowSeconds;
      break;
    case 'sleep':
      candidate = toEpochSeconds(signal.lastTickAt);
      if (nowSeconds - candidate < threshold) return null;
      break;
    case 'closed':
      candidate = toEpochSeconds(entry.lastActiveAt ?? entry.start);
      if (nowSeconds - candidate < threshold) return null;
      break;
  }

  // Clamp to [start, now]; the start wins if a clock skew put now before it.
  const end = Math.max(
    toEpochSeconds(entry.start),
    Math.min(candidate, nowSeconds),
  );
  return {
    entry: stopEntry(entry, fromEpochSeconds(end), signal.type, {
      settings,
      project,
    }),
    awaySeconds: Math.max(0, nowSeconds - end),
    action: settings.idleAction,
  };
}

/**
 * "Keep the N min": the user counts the away time after an idle stop.
 * Returns the entry with `end = now` (truncated to whole seconds) and
 * `stopReason: 'manual'` (the user chose the end). The rate snapshot is kept.
 * The timer does not restart; resuming is a separate `startTimer`.
 * Throws `Error` if the entry is running or its `stopReason` is not
 * idle/locked/sleep/closed; `RangeError` if `now` is before `entry.end`.
 */
export function keepIdleTime(entry: TimeEntry, now: IsoUtc): TimeEntry {
  assertIdleStopped(entry);
  const nowSeconds = toEpochSeconds(now);
  if (nowSeconds < toEpochSeconds(entry.end)) {
    throw new RangeError(`now ${now} is before the entry end ${entry.end}`);
  }
  return { ...entry, end: fromEpochSeconds(nowSeconds), stopReason: 'manual' };
}

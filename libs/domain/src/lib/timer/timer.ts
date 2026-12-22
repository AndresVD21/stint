import { effectiveRate } from '../billing/effective-rate';
import { normalizeInstant } from '../internal/validate';
import type { EntryId } from '../models/ids';
import type { Project } from '../models/project';
import type { Settings } from '../models/settings';
import type {
  NewEntryInput,
  StopReason,
  TimeEntry,
} from '../models/time-entry';
import type { IsoUtc } from '../models/primitives';
import { fromEpochSeconds, toEpochSeconds } from '../time/instant';

/**
 * What the domain needs to snapshot the effective rate when an entry stops.
 * `project` is the entry's project (omit for unassigned entries or a deleted project).
 */
export interface RateSource {
  readonly settings: Pick<Settings, 'defaultRateCents' | 'currency'>;
  readonly project?: Pick<Project, 'id' | 'hourlyRateCents' | 'currency'>;
}

/**
 * Ends a running entry at `end` (truncated to whole seconds, clamped so it is
 * never before `start`), sets `stopReason`, and snapshots
 * `rateCentsSnapshot = effectiveRate(rates.project, rates.settings).rateCents`.
 * Returns a new object; the input is not mutated.
 * Throws `Error` if the entry is not running, or if `rates.project` is given and
 * its `id` differs from `entry.projectId`.
 */
export function stopEntry(
  entry: TimeEntry,
  end: IsoUtc,
  reason: StopReason,
  rates: RateSource,
): TimeEntry {
  if (entry.end !== null) {
    throw new Error(`Entry ${entry.id} is not running`);
  }
  if (rates.project && rates.project.id !== entry.projectId) {
    throw new Error(
      `Rate project ${rates.project.id} is not the project of entry ${entry.id}`,
    );
  }
  const endSeconds = Math.max(toEpochSeconds(end), toEpochSeconds(entry.start));
  return {
    ...entry,
    end: fromEpochSeconds(endSeconds),
    stopReason: reason,
    rateCentsSnapshot: effectiveRate(rates.project, rates.settings).rateCents,
  };
}

export interface StartTimerContext {
  /** ID for the new entry (from `createId()`). */
  readonly id: EntryId;
  readonly settings: Pick<Settings, 'defaultRateCents' | 'currency'>;
  /** Project of the currently running entry, for its rate snapshot. */
  readonly runningProject?: Pick<
    Project,
    'id' | 'hourlyRateCents' | 'currency'
  >;
}

export interface StartTimerResult {
  /** The previously running entry, ended at `now` with `stopReason: 'switch'`; `null` if none was running. */
  readonly stopped: TimeEntry | null;
  /** The new running entry. */
  readonly started: TimeEntry;
}

/**
 * Starts a timer while keeping "one running entry at a time" (PLAN section 1).
 * - `started`: `{ id: ctx.id, start: now, end: null, lastActiveAt: now,
 *   billable: next.billable ?? true, projectId/taskId/note from next }`
 *   (no `stopReason`, no `rateCentsSnapshot`). `now` truncated to whole seconds.
 * - `stopped`: `stopEntry(running, now, 'switch', { settings, project: runningProject })`
 *   when `running` is not null, else `null`. Always stop + start, even when the
 *   same task is already running.
 * A `taskId` without `projectId` is a general task (ADR 0009). The function can't
 * tell whether that task has a project; the caller copies both from the `Task`.
 * Throws `Error` if `running` is not actually running (`end !== null`).
 */
export function startTimer(
  running: TimeEntry | null,
  next: NewEntryInput,
  now: IsoUtc,
  ctx: StartTimerContext,
): StartTimerResult {
  if (next.taskId !== undefined && !next.projectId) {
    throw new Error('A taskId requires a projectId');
  }
  if (running && running.end !== null) {
    throw new Error(`Entry ${running.id} is not running`);
  }
  const start = normalizeInstant(now);
  const stopped = running
    ? stopEntry(running, start, 'switch', {
        settings: ctx.settings,
        project: ctx.runningProject,
      })
    : null;
  const started: TimeEntry = {
    id: ctx.id,
    ...(next.projectId !== undefined ? { projectId: next.projectId } : {}),
    ...(next.taskId !== undefined ? { taskId: next.taskId } : {}),
    ...(next.note !== undefined ? { note: next.note } : {}),
    start,
    end: null,
    lastActiveAt: start,
    billable: next.billable ?? true,
  };
  return { stopped, started };
}

import type { EntryId, ProjectId, TaskId } from './ids';
import type { Cents, IsoUtc } from './primitives';

/** Why a running entry ended. Idle-type reasons: idle, locked, sleep, closed. */
export type StopReason =
  'manual' | 'switch' | 'idle' | 'locked' | 'sleep' | 'closed';

/** Stop reasons produced by idle detection (`resolveIdle`). */
export type IdleStopReason = Extract<
  StopReason,
  'idle' | 'locked' | 'sleep' | 'closed'
>;

export interface TimeEntry {
  readonly id: EntryId;
  readonly projectId?: ProjectId;
  /** If set, `projectId` is set too (a task always belongs to a project). */
  readonly taskId?: TaskId;
  readonly start: IsoUtc;
  /** `null` while running. At most one entry is running at a time. */
  readonly end: IsoUtc | null;
  readonly note?: string;
  readonly billable: boolean;
  /** Effective hourly rate copied onto the entry when it stops. */
  readonly rateCentsSnapshot?: Cents;
  /** Heartbeat while running: last moment the app was known to be alive. */
  readonly lastActiveAt?: IsoUtc;
  readonly stopReason?: StopReason;
}

/** What the user chooses when starting a timer. */
export interface NewEntryInput {
  readonly projectId?: ProjectId;
  /** Requires `projectId`. */
  readonly taskId?: TaskId;
  readonly note?: string;
  /** Default `true`. */
  readonly billable?: boolean;
}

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
  /** Without `projectId`, this is a general task (ADR 0009). Neither set: unassigned. */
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
  /** Copy `projectId` from the same task; leave it out for a general task (ADR 0009). */
  readonly taskId?: TaskId;
  readonly note?: string;
  /** Default `true`. */
  readonly billable?: boolean;
}

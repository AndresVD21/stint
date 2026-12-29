import { InjectionToken } from '@angular/core';
import type { Project, Settings, TimeEntry } from '@tt/domain';

/** What is stored at the moment of a change. It may differ from the signals (another tab). */
export interface TimerState {
  readonly running: TimeEntry | null;
  /** Project of the running entry. Absent if unassigned, on a general task, or deleted. */
  readonly runningProject?: Project;
  readonly settings: Settings;
}

/** The only way to write timer changes (ADR 0007). */
export interface TimerGate {
  /**
   * In one transaction: reads the state, calls `decide` once, and saves all the
   * entries it returns (matched by `id`); an empty array saves nothing.
   * `decide` must be synchronous. Resolves to the entry running afterwards.
   * Rejects and saves nothing if `decide` throws, storage fails, or more than
   * one entry would be running.
   */
  change(
    decide: (state: TimerState) => readonly TimeEntry[],
  ): Promise<TimeEntry | null>;
}

export const TIMER_GATE = new InjectionToken<TimerGate>('TIMER_GATE');

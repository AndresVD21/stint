import { InjectionToken, type Signal } from '@angular/core';
import type { NewEntryInput, Seconds, TimeEntry } from '@tt/domain';

/** What the UI uses to read and control the timer. */
export interface Timer {
  /** The running entry, or `null`. */
  readonly running: Signal<TimeEntry | null>;
  /** Whole seconds of the running entry at the clock's last tick; `0` when nothing runs. */
  readonly elapsed: Signal<Seconds>;
  /** Starts a new entry (unassigned by default). A running entry is stopped first. */
  start(next?: NewEntryInput): Promise<void>;
  /** Stops the running entry. Saves nothing if none is running. */
  stop(): Promise<void>;
  /** Like `start(next)`, but saves nothing if no entry is running. */
  switch(next: NewEntryInput): Promise<void>;
  /** For `TimerRuntime` only: the stored running entry changed. Saves nothing. */
  sync(running: TimeEntry | null): void;
}

export const TIMER = new InjectionToken<Timer>('TIMER');

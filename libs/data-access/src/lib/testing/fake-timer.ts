import { signal, type WritableSignal } from '@angular/core';
import type { NewEntryInput, Seconds, TimeEntry } from '@tt/domain';
import type { Timer } from '../timer/timer';

export type FakeTimerCall =
  | { readonly method: 'start'; readonly next?: NewEntryInput }
  | { readonly method: 'stop' }
  | { readonly method: 'switch'; readonly next: NewEntryInput }
  | { readonly method: 'sync'; readonly running: TimeEntry | null };

/** Tests set the signals themselves. The methods only record the call and resolve. */
export class FakeTimer implements Timer {
  readonly running: WritableSignal<TimeEntry | null> = signal(null);
  readonly elapsed: WritableSignal<Seconds> = signal(0);
  private readonly recorded: FakeTimerCall[] = [];

  /** Every call so far, oldest first. */
  get calls(): readonly FakeTimerCall[] {
    return [...this.recorded];
  }

  start(next?: NewEntryInput): Promise<void> {
    return this.record(
      next === undefined ? { method: 'start' } : { method: 'start', next },
    );
  }

  stop(): Promise<void> {
    return this.record({ method: 'stop' });
  }

  switch(next: NewEntryInput): Promise<void> {
    return this.record({ method: 'switch', next });
  }

  sync(running: TimeEntry | null): void {
    this.record({ method: 'sync', running });
  }

  private record(call: FakeTimerCall): Promise<void> {
    this.recorded.push(call);
    return Promise.resolve();
  }
}

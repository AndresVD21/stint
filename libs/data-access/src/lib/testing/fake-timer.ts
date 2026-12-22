import type { WritableSignal } from '@angular/core';
import type { NewEntryInput, Seconds, TimeEntry } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';
import type { Timer } from '../timer/timer';

export type FakeTimerCall =
  | { readonly method: 'start'; readonly next?: NewEntryInput }
  | { readonly method: 'stop' }
  | { readonly method: 'switch'; readonly next: NewEntryInput }
  | { readonly method: 'sync'; readonly running: TimeEntry | null };

/** Tests set the signals themselves. The methods only record the call and resolve. */
export class FakeTimer implements Timer {
  readonly running: WritableSignal<TimeEntry | null> = notImplemented();
  readonly elapsed: WritableSignal<Seconds> = notImplemented();
  readonly calls: readonly FakeTimerCall[] = notImplemented();

  start(next?: NewEntryInput): Promise<void> {
    return notImplemented(next);
  }

  stop(): Promise<void> {
    return notImplemented();
  }

  switch(next: NewEntryInput): Promise<void> {
    return notImplemented(next);
  }

  sync(running: TimeEntry | null): void {
    notImplemented(running);
  }
}

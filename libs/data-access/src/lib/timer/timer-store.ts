// HANDS-ON E2a
// Guide: docs/exercises/E2a-timer-store.md
import { Injectable, type Signal } from '@angular/core';
import type { NewEntryInput, Seconds, TimeEntry } from '@tt/domain';
import type { Timer } from './timer';

/**
 * The app's timer: which entry runs, how long it has run, and the commands
 * that change it. What each member must do is documented on `Timer`.
 */
@Injectable({ providedIn: 'root' })
export class TimerStore implements Timer {
  // HANDS-ON E2a
  readonly running: Signal<TimeEntry | null> = notImplementedYet('running');

  // HANDS-ON E2a
  readonly elapsed: Signal<Seconds> = notImplementedYet('elapsed');

  // HANDS-ON E2a
  start(next?: NewEntryInput): Promise<void> {
    return notImplementedYet('start', next);
  }

  // HANDS-ON E2a
  stop(): Promise<void> {
    return notImplementedYet('stop');
  }

  // HANDS-ON E2a
  switch(next: NewEntryInput): Promise<void> {
    return notImplementedYet('switch', next);
  }

  // HANDS-ON E2a
  sync(running: TimeEntry | null): void {
    notImplementedYet('sync', running);
  }
}

/** Placeholder for the parts you haven't written. Delete it when nothing calls it. */
function notImplementedYet(member: string, ...args: unknown[]): never {
  void args; // so lint doesn't report the parameters as unused
  throw new Error(`HANDS-ON E2a: not implemented yet (${member})`);
}

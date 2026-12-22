import { Injectable, type Signal } from '@angular/core';
import type { NewEntryInput, Seconds, TimeEntry } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';
import type { Timer } from './timer';

/**
 * Stands in for `TIMER` until exercise E2a is connected, so the app runs.
 * Nothing ever runs (`null`, `0`), `sync` does nothing, and the commands
 * reject with an `Error`. Delete it once `TimerStore` is connected.
 */
@Injectable({ providedIn: 'root' })
export class PendingTimer implements Timer {
  readonly running: Signal<TimeEntry | null> = notImplemented();
  readonly elapsed: Signal<Seconds> = notImplemented();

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

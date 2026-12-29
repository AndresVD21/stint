import { Injectable, signal, type Signal } from '@angular/core';
import type { Seconds, TimeEntry } from '@tt/domain';
import type { Timer } from './timer';

/**
 * Stands in for `TIMER` until exercise E2a is connected, so the app runs.
 * Nothing ever runs (`null`, `0`), `sync` does nothing, and the commands
 * reject with an `Error`. Delete it once `TimerStore` is connected.
 */
@Injectable({ providedIn: 'root' })
export class PendingTimer implements Timer {
  readonly running: Signal<TimeEntry | null> = signal(null).asReadonly();
  readonly elapsed: Signal<Seconds> = signal(0).asReadonly();

  start(): Promise<void> {
    return this.notConnected();
  }

  stop(): Promise<void> {
    return this.notConnected();
  }

  switch(): Promise<void> {
    return this.notConnected();
  }

  sync(): void {
    // Nothing to update: this timer never runs.
  }

  private notConnected(): Promise<never> {
    return Promise.reject(
      new Error(
        'The timer is not connected yet: finish exercise E2a, then provide TIMER with TimerStore in app.config.ts',
      ),
    );
  }
}

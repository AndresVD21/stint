import { Injectable, type Signal } from '@angular/core';
import { notImplemented } from '../internal/not-implemented';

/**
 * Connects storage, clock and activity monitor to `TIMER`. Started by
 * `provideDataAccess()`. Steps: docs/phases/phase-2.md, "Data flow".
 */
@Injectable({ providedIn: 'root' })
export class TimerRuntime {
  /** `true` once startup recovery has finished. Timer controls stay disabled until then. */
  readonly ready: Signal<boolean> = notImplemented();
  /** `true` when the browser can't open or write the database. */
  readonly storageError: Signal<boolean> = notImplemented();
}

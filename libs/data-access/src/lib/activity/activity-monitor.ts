import { InjectionToken, type Signal } from '@angular/core';
import type { IdleSignal, IsoUtc } from '@tt/domain';
import type { Observable } from 'rxjs';

/** Whether `IdleDetector` exists here, and its permission state. */
export type IdleCapability = 'unsupported' | 'prompt' | 'granted' | 'denied';

/**
 * - `away`: something that may end the entry; `resolveIdle` decides.
 * - `alive`: the app is running; save `lastActiveAt`.
 * - `returned`: first or later sign that the user is back.
 */
export type ActivityEvent =
  | { readonly type: 'away'; readonly signal: IdleSignal; readonly at: IsoUtc }
  | { readonly type: 'alive'; readonly at: IsoUtc }
  | { readonly type: 'returned'; readonly at: IsoUtc };

/** Reports activity; never decides or writes. Rules: docs/phases/phase-2.md, "Data flow". */
export interface ActivityMonitor {
  readonly capability: Signal<IdleCapability>;
  /**
   * Asks for the idle detection permission and updates `capability`. The browser
   * requires a user action: call it directly in a click handler, with no
   * `await` before it. Does nothing when `unsupported`.
   */
  requestPermission(): Promise<void>;
  /**
   * Listens while subscribed; unsubscribing removes every listener and timer.
   * It never emits `closed`: `TimerRuntime` handles that on startup.
   */
  watch(thresholdMinutes: number): Observable<ActivityEvent>;
}

export const ACTIVITY_MONITOR = new InjectionToken<ActivityMonitor>(
  'ACTIVITY_MONITOR',
);

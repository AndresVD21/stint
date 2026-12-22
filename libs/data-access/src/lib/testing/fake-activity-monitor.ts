import type { WritableSignal } from '@angular/core';
import type { Observable } from 'rxjs';
import type {
  ActivityEvent,
  ActivityMonitor,
  IdleCapability,
} from '../activity/activity-monitor';
import { notImplemented } from '../internal/not-implemented';

export class FakeActivityMonitor implements ActivityMonitor {
  /** Starts as `'granted'`. */
  readonly capability: WritableSignal<IdleCapability> = notImplemented();
  /** Thresholds of the current subscriptions, oldest first. Empty when nobody is watching. */
  readonly watching: readonly number[] = notImplemented();
  /** How often `requestPermission` was called. */
  readonly permissionRequests: number = notImplemented();

  /** Counts the call. Doesn't change `capability`; the test sets it. */
  requestPermission(): Promise<void> {
    return notImplemented();
  }

  watch(thresholdMinutes: number): Observable<ActivityEvent> {
    return notImplemented(thresholdMinutes);
  }

  /** Sends `event` to every current subscriber. */
  emit(event: ActivityEvent): void {
    notImplemented(event);
  }
}

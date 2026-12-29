import { signal, type WritableSignal } from '@angular/core';
import { Observable, type Subscriber } from 'rxjs';
import type {
  ActivityEvent,
  ActivityMonitor,
  IdleCapability,
} from '../activity/activity-monitor';

interface Watcher {
  readonly thresholdMinutes: number;
  readonly subscriber: Subscriber<ActivityEvent>;
}

export class FakeActivityMonitor implements ActivityMonitor {
  /** Starts as `'granted'`. */
  readonly capability: WritableSignal<IdleCapability> = signal('granted');
  private readonly watchers = new Set<Watcher>();
  private requests = 0;

  /** Thresholds of the current subscriptions, oldest first. Empty when nobody is watching. */
  get watching(): readonly number[] {
    return [...this.watchers].map((watcher) => watcher.thresholdMinutes);
  }

  /** How often `requestPermission` was called. */
  get permissionRequests(): number {
    return this.requests;
  }

  /** Counts the call. Doesn't change `capability`; the test sets it. */
  requestPermission(): Promise<void> {
    this.requests += 1;
    return Promise.resolve();
  }

  watch(thresholdMinutes: number): Observable<ActivityEvent> {
    return new Observable<ActivityEvent>((subscriber) => {
      const watcher: Watcher = { thresholdMinutes, subscriber };
      this.watchers.add(watcher);
      return () => this.watchers.delete(watcher);
    });
  }

  /** Sends `event` to every current subscriber. */
  emit(event: ActivityEvent): void {
    for (const { subscriber } of [...this.watchers]) {
      subscriber.next(event);
    }
  }
}

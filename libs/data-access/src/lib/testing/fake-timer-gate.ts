import type { TimeEntry } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';
import type { TimerGate, TimerState } from '../timer/timer-gate';

/** The `TimerGate` contract in memory, without a database. */
export class FakeTimerGate implements TimerGate {
  /** One item per `change` call that succeeded: the entries it saved (possibly none). */
  readonly saves: readonly (readonly TimeEntry[])[] = notImplemented();

  /** Defaults: nothing running, `defaultSettings('UTC')`. */
  constructor(initial?: Partial<TimerState>) {
    notImplemented(initial);
  }

  change(
    decide: (state: TimerState) => readonly TimeEntry[],
  ): Promise<TimeEntry | null> {
    return notImplemented(decide);
  }

  /** Changes what is stored, as another tab would. */
  setState(patch: Partial<TimerState>): void {
    notImplemented(patch);
  }

  /** Makes the next `change` reject with `error` and save nothing. */
  failNext(error: Error): void {
    notImplemented(error);
  }
}

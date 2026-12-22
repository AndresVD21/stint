import { Injectable, type Signal } from '@angular/core';
import type { EntryId, IdleAction, IdleStopReason, IsoUtc } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';

/** Saved together with an idle stop; stays until answered or replaced by a newer one (ADR 0008). */
export interface AwayNotice {
  readonly entryId: EntryId;
  /** The `idleAction` setting at the time of the stop. */
  readonly action: IdleAction;
  readonly reason: IdleStopReason;
  readonly stoppedAt: IsoUtc;
  /** First sign that the user was back; `null` until then. */
  readonly returnedAt: IsoUtc | null;
}

/** State and choices of the "You were away" banner. Every choice removes the notice. */
@Injectable({ providedIn: 'root' })
export class AwayStore {
  readonly notice: Signal<AwayNotice | null> = notImplemented();
  /**
   * Where "Keep" would end the entry: the domain's `keepableUntil` for
   * `returnedAt` (or now, while that is `null`). `null` hides Keep.
   */
  readonly keepableUntil: Signal<IsoUtc | null> = notImplemented();

  /** Starts a new entry with the same project, task, note and billable flag. */
  resume(): Promise<void> {
    return notImplemented();
  }

  /** Counts the away time up to `keepableUntil`. Doesn't start or stop anything. */
  keep(): Promise<void> {
    return notImplemented();
  }

  /** `'ask'` only: the same entry runs again. If another entry is running by now, does what `keep` does. */
  keepGoing(): Promise<void> {
    return notImplemented();
  }

  /** Leaves the entry as it was stopped. */
  dismiss(): Promise<void> {
    return notImplemented();
  }
}

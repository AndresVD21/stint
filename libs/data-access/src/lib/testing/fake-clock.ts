import type { WritableSignal } from '@angular/core';
import type { IsoUtc, Seconds } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';
import type { Clock } from '../time/clock';

/** A clock that moves only when told to. */
export class FakeClock implements Clock {
  readonly now: WritableSignal<IsoUtc> = notImplemented();

  /** Both `now()` and `read()` begin at `start`. */
  constructor(start: IsoUtc) {
    notImplemented(start);
  }

  read(): IsoUtc {
    return notImplemented();
  }

  /** Time passes and the clock ticks: moves `read()` and `now()`. */
  advance(seconds: Seconds): void {
    notImplemented(seconds);
  }

  /** Time passes without a tick: moves `read()` only. */
  advanceWithoutTick(seconds: Seconds): void {
    notImplemented(seconds);
  }
}

import { signal, type WritableSignal } from '@angular/core';
import type { IsoUtc, Seconds } from '@tt/domain';
import type { Clock } from '../time/clock';

/** A clock that moves only when told to. */
export class FakeClock implements Clock {
  /** Setting it directly doesn't move `read()`; use `advance` for time that passes. */
  readonly now: WritableSignal<IsoUtc>;
  private current: IsoUtc;

  /** Both `now()` and `read()` begin at `start`. */
  constructor(start: IsoUtc) {
    if (
      !/(Z|[+-]\d{2}:\d{2})$/i.test(start) ||
      Number.isNaN(Date.parse(start))
    ) {
      throw new RangeError(
        `FakeClock needs an ISO time with a zone, like '2026-01-15T09:00:00.000Z', but got '${start}'`,
      );
    }
    this.current = new Date(start).toISOString();
    this.now = signal(this.current);
  }

  read(): IsoUtc {
    return this.current;
  }

  /** Time passes and the clock ticks: moves `read()` and `now()`. */
  advance(seconds: Seconds): void {
    this.advanceWithoutTick(seconds);
    this.now.set(this.current);
  }

  /** Time passes without a tick: moves `read()` only. */
  advanceWithoutTick(seconds: Seconds): void {
    if (!Number.isSafeInteger(seconds) || seconds < 0) {
      throw new RangeError(
        `FakeClock advances by whole seconds, 0 or more, but got ${seconds}`,
      );
    }
    this.current = new Date(
      Date.parse(this.current) + seconds * 1000,
    ).toISOString();
  }
}

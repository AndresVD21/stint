import {
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  InjectionToken,
  signal,
  type Signal,
} from '@angular/core';
import type { IsoUtc } from '@tt/domain';
import type { Clock } from './clock';

/** Turns the clock's ticks on and off; separate from `Clock` because only `TimerRuntime` may. */
export interface Ticker {
  setTicking(on: boolean): void;
}

/** While nothing runs: often enough for the date to change at midnight. */
const RESTING_TICK_MS = 60_000;
const TICK_MS = 1000;

export const TICKER = new InjectionToken<Ticker>('TICKER');

/** The device's clock. The only place that reads the system time. */
@Injectable({ providedIn: 'root' })
export class SystemClock implements Clock, Ticker {
  private readonly document = inject(DOCUMENT);
  private readonly lastTick = signal<IsoUtc>(this.read());
  private ticking = false;
  private timeout: ReturnType<typeof setTimeout> | undefined;

  readonly now: Signal<IsoUtc> = this.lastTick.asReadonly();

  constructor() {
    this.schedule();
    const onVisibilityChange = () => {
      if (this.document.visibilityState === 'visible') {
        this.tick();
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
      clearTimeout(this.timeout);
    });
  }

  read(): IsoUtc {
    return new Date().toISOString();
  }

  /** Turning it on ticks at once. */
  setTicking(on: boolean): void {
    if (on === this.ticking) {
      return;
    }
    this.ticking = on;
    if (on) {
      this.tick();
    } else {
      this.schedule();
    }
  }

  private tick(): void {
    this.lastTick.set(this.read());
    this.schedule();
  }

  private schedule(): void {
    // Aim for the start of the next second or minute: a plain interval drifts,
    // and then the display skips a second now and then.
    const period = this.ticking ? TICK_MS : RESTING_TICK_MS;
    clearTimeout(this.timeout);
    this.timeout = setTimeout(
      () => this.tick(),
      period - (Date.now() % period),
    );
  }
}

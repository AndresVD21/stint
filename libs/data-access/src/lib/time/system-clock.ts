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
    const onVisibilityChange = () => {
      if (this.document.visibilityState === 'visible') {
        this.tick();
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
      this.setTicking(false);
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
      clearTimeout(this.timeout);
    }
  }

  private tick(): void {
    this.lastTick.set(this.read());
    if (this.ticking) {
      // Aim for the start of the next second: a plain 1 s interval drifts, and
      // then the display skips a second now and then.
      clearTimeout(this.timeout);
      this.timeout = setTimeout(() => this.tick(), 1000 - (Date.now() % 1000));
    }
  }
}

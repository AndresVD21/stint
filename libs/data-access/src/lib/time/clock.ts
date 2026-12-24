import { InjectionToken, type Signal } from '@angular/core';
import type { IsoUtc } from '@tt/domain';

/** The app's only source of time. Never call `Date.now()` or `new Date()` elsewhere. */
export interface Clock {
  /**
   * The last tick, for display. Updates every second while an entry runs,
   * otherwise every minute, and when the page becomes visible. In a background tab it can be a minute old.
   */
  readonly now: Signal<IsoUtc>;
  /** The exact current time, for anything that is saved. */
  read(): IsoUtc;
}

export const CLOCK = new InjectionToken<Clock>('CLOCK');

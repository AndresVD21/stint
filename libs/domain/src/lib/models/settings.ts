import { assertTimeZone } from '../internal/time-zone';
import type { Cents, CurrencyCode, TimeZone } from './primitives';

/** Billing rounding per entry: none, or round up to the next N minutes. */
export type RoundingRule = 'none' | 6 | 15 | 30;

/** First day of the week: 0 = Sunday, 1 = Monday. */
export type WeekStartsOn = 0 | 1;

/** What happens when idleness is detected (PLAN section 2). */
export type IdleAction = 'stop' | 'ask';

export interface Settings {
  readonly defaultRateCents: Cents;
  readonly currency: CurrencyCode;
  readonly weekStartsOn: WeekStartsOn;
  readonly rounding: RoundingRule;
  /** IANA zone used for local-day bucketing and ranges. */
  readonly timezone: TimeZone;
  /** Positive integer. Default 10. */
  readonly idleThresholdMinutes: number;
  /** Default `'stop'`. */
  readonly idleAction: IdleAction;
}

/**
 * Settings for a first launch:
 * `{ defaultRateCents: 0, currency: 'USD', weekStartsOn: 1, rounding: 'none',
 *    timezone, idleThresholdMinutes: 10, idleAction: 'stop' }`.
 * The caller passes the zone (the app reads it from `Intl` at startup).
 * Throws `RangeError` if `timezone` is not a valid IANA zone.
 */
export function defaultSettings(timezone: TimeZone): Settings {
  assertTimeZone(timezone);
  return {
    defaultRateCents: 0,
    currency: 'USD',
    weekStartsOn: 1,
    rounding: 'none',
    timezone,
    idleThresholdMinutes: 10,
    idleAction: 'stop',
  };
}

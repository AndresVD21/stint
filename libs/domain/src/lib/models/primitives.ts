/**
 * Primitive value types shared by the whole domain (ADR 0002).
 * Plain aliases, not branded: they document intent and keep fakes simple.
 */

/**
 * An instant in UTC, as an ISO 8601 string.
 * Inputs may be any ISO 8601 string with `Z` or an explicit offset.
 * Outputs are always `Date.prototype.toISOString()` form truncated to whole
 * seconds, e.g. `2026-03-29T00:59:59.000Z`.
 */
export type IsoUtc = string;

/** A calendar day in the user's time zone, `YYYY-MM-DD` (no time, no zone). */
export type LocalDate = string;

/** An IANA time zone name, e.g. `Europe/Madrid`. */
export type TimeZone = string;

/** A duration in whole seconds. Never negative. */
export type Seconds = number;

/** Money in minor units (cents). Integer, never a float. */
export type Cents = number;

/** ISO 4217 currency code, three upper-case letters, e.g. `EUR`. */
export type CurrencyCode = string;

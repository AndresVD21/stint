import type { IsoUtc } from '../models/primitives';

/**
 * ISO 8601 date-time with `Z` or an explicit offset. A string without a zone
 * is rejected: `Date.parse` would read it in the runtime's own zone.
 */
const ISO_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;

/**
 * Whole seconds since the Unix epoch, floored: `Math.floor(Date.parse(iso) / 1000)`.
 * All domain time math works on this, so sub-second parts never leak into
 * durations (ADR 0002). Throws `RangeError` if `iso` does not parse.
 */
export function toEpochSeconds(iso: IsoUtc): number {
  const ms =
    typeof iso === 'string' && ISO_WITH_ZONE.test(iso)
      ? Date.parse(iso)
      : Number.NaN;
  if (Number.isNaN(ms)) {
    throw new RangeError(`Invalid ISO instant: ${String(iso)}`);
  }
  return Math.floor(ms / 1000);
}

/** Canonical UTC string for whole epoch seconds, e.g. `2026-01-01T00:00:00.000Z`. */
export function fromEpochSeconds(seconds: number): IsoUtc {
  if (!Number.isSafeInteger(seconds)) {
    throw new RangeError(`Epoch seconds must be an integer: ${seconds}`);
  }
  // toISOString throws RangeError outside the Date range.
  return new Date(seconds * 1000).toISOString();
}

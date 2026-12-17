import type { IsoUtc } from '../models/primitives';
import { fromEpochSeconds, toEpochSeconds } from '../time/instant';

/** Trims `value`; throws `RangeError` if it is not a string or is blank. */
export function requireText(value: string, label: string): string {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (trimmed === '') {
    throw new RangeError(`${label} must not be empty`);
  }
  return trimmed;
}

/** Canonical whole-second UTC form of `instant` (ADR 0002). Throws `RangeError` if invalid. */
export function normalizeInstant(instant: IsoUtc): IsoUtc {
  return fromEpochSeconds(toEpochSeconds(instant));
}

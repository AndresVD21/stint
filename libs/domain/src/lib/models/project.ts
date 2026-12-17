import { normalizeInstant, requireText } from '../internal/validate';
import type { ProjectId } from './ids';
import type { Cents, CurrencyCode, IsoUtc } from './primitives';

/** ISO 4217 form: three upper-case letters. */
const CURRENCY = /^[A-Z]{3}$/;

export interface Project {
  readonly id: ProjectId;
  readonly name: string;
  /** CSS color value or design-token name; the domain does not interpret it. */
  readonly color: string;
  readonly client?: string;
  /** Hourly rate in cents. `undefined` means "use settings.defaultRateCents". `0` is a real rate. */
  readonly hourlyRateCents?: Cents;
  readonly currency: CurrencyCode;
  readonly archived: boolean;
  readonly createdAt: IsoUtc;
}

export interface NewProjectInput {
  readonly name: string;
  readonly color: string;
  readonly client?: string;
  readonly hourlyRateCents?: Cents;
  readonly currency: CurrencyCode;
}

/** Identity and time for a factory: the caller supplies both (ADR 0002, 0002). */
export interface CreateContext {
  readonly id: string;
  readonly now: IsoUtc;
}

/**
 * Builds a new, non-archived project with `createdAt = now`.
 * Trims `name` and `client` (an empty client becomes `undefined`).
 * Throws `RangeError` if the trimmed name is empty, `hourlyRateCents` is not a
 * non-negative safe integer, or `currency` is not three upper-case letters.
 */
export function createProject(
  input: NewProjectInput,
  ctx: CreateContext,
): Project {
  const name = requireText(input.name, 'Project name');
  const client =
    typeof input.client === 'string' ? input.client.trim() : undefined;
  const rate = input.hourlyRateCents;
  if (rate !== undefined && !(Number.isSafeInteger(rate) && rate >= 0)) {
    throw new RangeError(`Invalid hourly rate (cents): ${rate}`);
  }
  if (typeof input.currency !== 'string' || !CURRENCY.test(input.currency)) {
    throw new RangeError(`Invalid currency code: ${String(input.currency)}`);
  }
  return {
    id: ctx.id,
    name,
    color: input.color,
    ...(client ? { client } : {}),
    ...(rate !== undefined ? { hourlyRateCents: rate } : {}),
    currency: input.currency,
    archived: false,
    createdAt: normalizeInstant(ctx.now),
  };
}

import type { Project } from '../models/project';
import type { Settings } from '../models/settings';
import type { Cents, CurrencyCode } from '../models/primitives';

export interface EffectiveRate {
  /** Hourly rate in cents. */
  readonly rateCents: Cents;
  readonly currency: CurrencyCode;
  /** Where the rate came from, for UI hints such as "inherits default". */
  readonly source: 'project' | 'default';
}

/**
 * `project.hourlyRateCents ?? settings.defaultRateCents` (PLAN section 1), with
 * the matching currency:
 * - project has a rate (including `0`): `{ rateCents: project rate, currency: project.currency, source: 'project' }`
 * - no project (`undefined`/`null`, e.g. unassigned entry or deleted project) or
 *   project without a rate: `{ rateCents: settings.defaultRateCents, currency: settings.currency, source: 'default' }`
 * Archived projects still bill at their rate.
 */
export function effectiveRate(
  project: Pick<Project, 'hourlyRateCents' | 'currency'> | null | undefined,
  settings: Pick<Settings, 'defaultRateCents' | 'currency'>,
): EffectiveRate {
  // `!= null`: rows read from storage may carry `null` for "no rate".
  if (project?.hourlyRateCents != null) {
    return {
      rateCents: project.hourlyRateCents,
      currency: project.currency,
      source: 'project',
    };
  }
  return {
    rateCents: settings.defaultRateCents,
    currency: settings.currency,
    source: 'default',
  };
}

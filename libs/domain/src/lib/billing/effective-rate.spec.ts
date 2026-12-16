import type { Project } from '../models/project';
import { effectiveRate } from './effective-rate';

const SETTINGS = { defaultRateCents: 5000, currency: 'EUR' };

describe('effectiveRate', () => {
  it('uses the project rate and currency when the project has a rate', () => {
    expect(
      effectiveRate({ hourlyRateCents: 8000, currency: 'USD' }, SETTINGS),
    ).toEqual({ rateCents: 8000, currency: 'USD', source: 'project' });
  });

  it('treats a project rate of 0 as a real rate', () => {
    expect(
      effectiveRate({ hourlyRateCents: 0, currency: 'USD' }, SETTINGS),
    ).toEqual({ rateCents: 0, currency: 'USD', source: 'project' });
  });

  it('falls back to the default rate and currency for a project without a rate', () => {
    expect(effectiveRate({ currency: 'USD' }, SETTINGS)).toEqual({
      rateCents: 5000,
      currency: 'EUR',
      source: 'default',
    });
  });

  it('falls back when the stored rate is null', () => {
    const project = {
      hourlyRateCents: null,
      currency: 'USD',
    } as unknown as Pick<Project, 'hourlyRateCents' | 'currency'>;
    expect(effectiveRate(project, SETTINGS)).toEqual({
      rateCents: 5000,
      currency: 'EUR',
      source: 'default',
    });
  });

  it.each([null, undefined])(
    'falls back to the default for project %s',
    (project) => {
      expect(effectiveRate(project, SETTINGS)).toEqual({
        rateCents: 5000,
        currency: 'EUR',
        source: 'default',
      });
    },
  );

  it('still bills an archived project at its rate', () => {
    const archived: Project = {
      id: 'p1',
      name: 'Old',
      color: 'gray',
      hourlyRateCents: 7000,
      currency: 'EUR',
      archived: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    expect(effectiveRate(archived, SETTINGS).rateCents).toBe(7000);
  });
});

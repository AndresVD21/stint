import { createProject, type NewProjectInput } from './project';

const CTX = { id: 'p1', now: '2026-12-16T10:00:00.000Z' };
const INPUT: NewProjectInput = {
  name: 'Website',
  color: 'teal',
  client: 'ACME',
  hourlyRateCents: 8000,
  currency: 'EUR',
};

describe('createProject', () => {
  it('sets id, createdAt = now and archived: false', () => {
    expect(createProject(INPUT, CTX)).toEqual({
      id: 'p1',
      name: 'Website',
      color: 'teal',
      client: 'ACME',
      hourlyRateCents: 8000,
      currency: 'EUR',
      archived: false,
      createdAt: '2026-12-16T10:00:00.000Z',
    });
  });

  it('writes createdAt as whole seconds in UTC', () => {
    expect(
      createProject(INPUT, { id: 'p1', now: '2026-12-16T11:00:00.750+01:00' })
        .createdAt,
    ).toBe('2026-12-16T10:00:00.000Z');
  });

  it('trims name and client', () => {
    const project = createProject(
      { ...INPUT, name: '  Website  ', client: ' ACME ' },
      CTX,
    );
    expect(project.name).toBe('Website');
    expect(project.client).toBe('ACME');
  });

  it('turns a blank client into undefined', () => {
    const project = createProject({ ...INPUT, client: '  ' }, CTX);
    expect(project.client).toBeUndefined();
    expect('client' in project).toBe(false);
  });

  it('leaves out client and rate when not given', () => {
    const project = createProject(
      { name: 'Internal', color: 'gray', currency: 'USD' },
      CTX,
    );
    expect(project).toEqual({
      id: 'p1',
      name: 'Internal',
      color: 'gray',
      currency: 'USD',
      archived: false,
      createdAt: '2026-12-16T10:00:00.000Z',
    });
    expect('hourlyRateCents' in project).toBe(false);
  });

  it('keeps hourlyRateCents: 0 (a real rate)', () => {
    expect(
      createProject({ ...INPUT, hourlyRateCents: 0 }, CTX).hourlyRateCents,
    ).toBe(0);
  });

  it('does not mutate the input', () => {
    const input = Object.freeze({ ...INPUT, name: '  Website ' });
    createProject(input, CTX);
    expect(input.name).toBe('  Website ');
  });

  it.each(['', '   '])('rejects the empty name %j', (name) => {
    expect(() => createProject({ ...INPUT, name }, CTX)).toThrow(RangeError);
  });

  it.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])(
    'rejects the rate %d',
    (hourlyRateCents) => {
      expect(() => createProject({ ...INPUT, hourlyRateCents }, CTX)).toThrow(
        RangeError,
      );
    },
  );

  it.each(['eur', 'EU', 'EURO', '', 'E1R'])(
    'rejects the currency %j',
    (currency) => {
      expect(() => createProject({ ...INPUT, currency }, CTX)).toThrow(
        RangeError,
      );
    },
  );

  it('rejects an invalid now', () => {
    expect(() => createProject(INPUT, { id: 'p1', now: 'today' })).toThrow(
      RangeError,
    );
  });
});

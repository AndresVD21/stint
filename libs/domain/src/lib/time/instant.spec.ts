import { fromEpochSeconds, toEpochSeconds } from './instant';

describe('toEpochSeconds', () => {
  it('returns whole seconds since the epoch', () => {
    expect(toEpochSeconds('1970-01-01T00:00:00Z')).toBe(0);
    expect(toEpochSeconds('2026-01-01T00:00:00.000Z')).toBe(1_767_225_600);
  });

  it('floors milliseconds', () => {
    expect(toEpochSeconds('2026-01-01T00:00:00.999Z')).toBe(
      toEpochSeconds('2026-01-01T00:00:00Z'),
    );
  });

  it('floors before the epoch too (towards -infinity)', () => {
    expect(toEpochSeconds('1969-12-31T23:59:59.500Z')).toBe(-1);
  });

  it('accepts explicit offsets', () => {
    expect(toEpochSeconds('2026-01-01T01:00:00+01:00')).toBe(
      toEpochSeconds('2026-01-01T00:00:00Z'),
    );
    expect(toEpochSeconds('2025-12-31T19:00:00-05:00')).toBe(
      toEpochSeconds('2026-01-01T00:00:00Z'),
    );
  });

  it.each([
    'garbage',
    '',
    '2026-13-01T00:00:00Z',
    '2026-01-01',
    // No offset: the runtime would read it in its own zone, so it is rejected.
    '2026-01-01T00:00:00',
    'Thu, 01 Jan 2026 00:00:00 GMT',
  ])('throws RangeError for %j', (value) => {
    expect(() => toEpochSeconds(value)).toThrow(RangeError);
  });

  it('throws RangeError for a non-string value', () => {
    expect(() => toEpochSeconds(undefined as unknown as string)).toThrow(
      RangeError,
    );
  });
});

describe('fromEpochSeconds', () => {
  it('returns the canonical UTC form with .000Z', () => {
    expect(fromEpochSeconds(0)).toBe('1970-01-01T00:00:00.000Z');
    expect(fromEpochSeconds(1_767_225_600)).toBe('2026-01-01T00:00:00.000Z');
  });

  it('round-trips with toEpochSeconds', () => {
    const iso = '2026-03-29T00:59:59.000Z';
    expect(fromEpochSeconds(toEpochSeconds(iso))).toBe(iso);
  });

  it.each([1.5, Number.NaN, Number.POSITIVE_INFINITY, 1e15])(
    'throws RangeError for %d',
    (value) => {
      expect(() => fromEpochSeconds(value)).toThrow(RangeError);
    },
  );
});

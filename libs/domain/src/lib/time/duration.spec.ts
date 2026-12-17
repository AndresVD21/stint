import { durationOf } from './duration';

describe('durationOf', () => {
  it('uses end for an ended entry, regardless of now', () => {
    const entry = {
      start: '2026-12-16T09:00:00.000Z',
      end: '2026-12-16T10:30:00.000Z',
    };
    expect(durationOf(entry, '2026-12-16T12:00:00.000Z')).toBe(5400);
    expect(durationOf(entry, '2020-01-01T00:00:00.000Z')).toBe(5400);
  });

  it('does not read now for an ended entry', () => {
    const entry = {
      start: '2026-12-16T09:00:00.000Z',
      end: '2026-12-16T10:30:00.000Z',
    };
    expect(durationOf(entry, 'not a date')).toBe(5400);
  });

  it('counts a running entry up to now', () => {
    expect(
      durationOf(
        { start: '2026-12-16T09:00:00.000Z', end: null },
        '2026-12-16T09:01:05.000Z',
      ),
    ).toBe(65);
  });

  it('gives 0 when now is before the start of a running entry', () => {
    expect(
      durationOf(
        { start: '2026-12-16T09:00:00.000Z', end: null },
        '2026-12-16T08:00:00.000Z',
      ),
    ).toBe(0);
  });

  it('gives 0 when end is before start', () => {
    expect(
      durationOf(
        { start: '2026-12-16T10:00:00.000Z', end: '2026-12-16T09:00:00.000Z' },
        '2026-12-16T12:00:00.000Z',
      ),
    ).toBe(0);
  });

  it('gives 0 for a zero-length entry', () => {
    expect(
      durationOf(
        { start: '2026-12-16T10:00:00.000Z', end: '2026-12-16T10:00:00.000Z' },
        '2026-12-16T12:00:00.000Z',
      ),
    ).toBe(0);
  });

  it('floors milliseconds per endpoint', () => {
    expect(
      durationOf(
        { start: '2026-12-16T10:00:00.900Z', end: '2026-12-16T10:00:01.100Z' },
        '2026-12-16T12:00:00.000Z',
      ),
    ).toBe(1);
  });

  it('counts real elapsed time across a DST change', () => {
    // Madrid 2026-03-29: local 00:00 to 06:00 is only 5 hours.
    expect(
      durationOf(
        { start: '2026-03-28T23:00:00.000Z', end: '2026-03-29T04:00:00.000Z' },
        '2026-03-30T00:00:00.000Z',
      ),
    ).toBe(5 * 3600);
  });

  it('throws RangeError for an invalid timestamp', () => {
    expect(() =>
      durationOf({ start: 'x', end: null }, '2026-12-16T12:00:00.000Z'),
    ).toThrow(RangeError);
  });
});

import type { TimeEntry } from '../models/time-entry';
import { bucket } from './bucket';

const MADRID_MONDAY = { timezone: 'Europe/Madrid', weekStartsOn: 1 } as const;
const MADRID_SUNDAY = { timezone: 'Europe/Madrid', weekStartsOn: 0 } as const;
const NOW = '2027-02-01T00:00:00.000Z';

let nextId = 0;
function entry(start: string, end: string | null, billable = true): TimeEntry {
  nextId += 1;
  return { id: `e${nextId}`, start, end, billable };
}

describe('bucket', () => {
  it("'day' over 7 days returns 7 ordered buckets, empty days with 0", () => {
    const entries = [
      entry('2026-12-15T08:00:00.000Z', '2026-12-15T09:00:00.000Z'), // Tue
      entry('2026-12-17T08:00:00.000Z', '2026-12-17T08:30:00.000Z'), // Thu
    ];
    expect(
      bucket(
        entries,
        'day',
        { from: '2026-12-14', to: '2026-12-20' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toEqual([
      { from: '2026-12-14', to: '2026-12-14', seconds: 0, billableSeconds: 0 },
      {
        from: '2026-12-15',
        to: '2026-12-15',
        seconds: 3600,
        billableSeconds: 3600,
      },
      { from: '2026-12-16', to: '2026-12-16', seconds: 0, billableSeconds: 0 },
      {
        from: '2026-12-17',
        to: '2026-12-17',
        seconds: 1800,
        billableSeconds: 1800,
      },
      { from: '2026-12-18', to: '2026-12-18', seconds: 0, billableSeconds: 0 },
      { from: '2026-12-19', to: '2026-12-19', seconds: 0, billableSeconds: 0 },
      { from: '2026-12-20', to: '2026-12-20', seconds: 0, billableSeconds: 0 },
    ]);
  });

  it('returns empty buckets when there are no entries', () => {
    expect(
      bucket(
        [],
        'day',
        { from: '2026-12-16', to: '2026-12-16' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toEqual([
      { from: '2026-12-16', to: '2026-12-16', seconds: 0, billableSeconds: 0 },
    ]);
  });

  it("'week' puts a Sunday entry in different buckets for Monday vs Sunday start, clipped to the range", () => {
    // Sunday 2026-12-13, 10:00-11:00 local.
    const sunday = entry(
      '2026-12-13T09:00:00.000Z',
      '2026-12-13T10:00:00.000Z',
    );
    const range = { from: '2026-12-09', to: '2026-12-23' }; // Wed .. Wed

    expect(bucket([sunday], 'week', range, NOW, MADRID_MONDAY)).toEqual([
      {
        from: '2026-12-09',
        to: '2026-12-13',
        seconds: 3600,
        billableSeconds: 3600,
      },
      { from: '2026-12-14', to: '2026-12-20', seconds: 0, billableSeconds: 0 },
      { from: '2026-12-21', to: '2026-12-23', seconds: 0, billableSeconds: 0 },
    ]);

    expect(bucket([sunday], 'week', range, NOW, MADRID_SUNDAY)).toEqual([
      { from: '2026-12-09', to: '2026-12-12', seconds: 0, billableSeconds: 0 },
      {
        from: '2026-12-13',
        to: '2026-12-19',
        seconds: 3600,
        billableSeconds: 3600,
      },
      { from: '2026-12-20', to: '2026-12-23', seconds: 0, billableSeconds: 0 },
    ]);
  });

  it("'week' with a range that is exactly one week gives one bucket", () => {
    expect(
      bucket(
        [],
        'week',
        { from: '2026-12-14', to: '2026-12-20' },
        NOW,
        MADRID_MONDAY,
      ).map((b) => [b.from, b.to]),
    ).toEqual([['2026-12-14', '2026-12-20']]);
  });

  it("'month' across a year boundary returns December then January", () => {
    const entries = [
      entry('2026-12-31T10:00:00.000Z', '2026-12-31T11:00:00.000Z'),
      entry('2027-01-02T10:00:00.000Z', '2027-01-02T12:00:00.000Z'),
    ];
    expect(
      bucket(
        entries,
        'month',
        { from: '2026-12-15', to: '2027-01-15' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toEqual([
      {
        from: '2026-12-15',
        to: '2026-12-31',
        seconds: 3600,
        billableSeconds: 3600,
      },
      {
        from: '2027-01-01',
        to: '2027-01-15',
        seconds: 7200,
        billableSeconds: 7200,
      },
    ]);
  });

  it("'month' over full months uses each month's length", () => {
    expect(
      bucket(
        [],
        'month',
        { from: '2028-01-01', to: '2028-03-31' },
        NOW,
        MADRID_MONDAY,
      ).map((b) => [b.from, b.to]),
    ).toEqual([
      ['2028-01-01', '2028-01-31'],
      ['2028-02-01', '2028-02-29'],
      ['2028-03-01', '2028-03-31'],
    ]);
  });

  it('adds an entry crossing local midnight to both days', () => {
    const crossing = entry(
      '2026-12-16T21:00:00.000Z', // 22:00 local
      '2026-12-17T01:00:00.000Z', // 02:00 local
    );
    expect(
      bucket(
        [crossing],
        'day',
        { from: '2026-12-16', to: '2026-12-17' },
        NOW,
        MADRID_MONDAY,
      ).map((b) => b.seconds),
    ).toEqual([7200, 7200]);
  });

  it('counts only the part of an entry inside the range', () => {
    const crossing = entry(
      '2026-12-16T21:00:00.000Z',
      '2026-12-17T01:00:00.000Z',
    );
    expect(
      bucket(
        [crossing],
        'day',
        { from: '2026-12-17', to: '2026-12-18' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toEqual([
      {
        from: '2026-12-17',
        to: '2026-12-17',
        seconds: 7200,
        billableSeconds: 7200,
      },
      { from: '2026-12-18', to: '2026-12-18', seconds: 0, billableSeconds: 0 },
    ]);
  });

  it('ignores entries entirely outside the range', () => {
    const outside = entry(
      '2026-11-16T09:00:00.000Z',
      '2026-11-16T10:00:00.000Z',
    );
    expect(
      bucket(
        [outside],
        'month',
        { from: '2026-12-01', to: '2026-12-31' },
        NOW,
        MADRID_MONDAY,
      )[0].seconds,
    ).toBe(0);
  });

  it('counts billableSeconds only from billable entries', () => {
    const entries = [
      entry('2026-12-16T08:00:00.000Z', '2026-12-16T09:00:00.000Z', true),
      entry('2026-12-16T10:00:00.000Z', '2026-12-16T10:30:00.000Z', false),
    ];
    expect(
      bucket(
        entries,
        'day',
        { from: '2026-12-16', to: '2026-12-16' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toEqual([
      {
        from: '2026-12-16',
        to: '2026-12-16',
        seconds: 5400,
        billableSeconds: 3600,
      },
    ]);
  });

  it('counts a running entry up to now', () => {
    const running = entry('2026-12-16T21:00:00.000Z', null);
    expect(
      bucket(
        [running],
        'day',
        { from: '2026-12-16', to: '2026-12-18' },
        '2026-12-16T23:30:00.000Z',
        MADRID_MONDAY,
      ).map((b) => [b.from, b.seconds, b.billableSeconds]),
    ).toEqual([
      ['2026-12-16', 7200, 7200],
      ['2026-12-17', 1800, 1800],
      ['2026-12-18', 0, 0],
    ]);
  });

  it('uses the real length of a DST day', () => {
    const allDay = entry(
      '2026-10-24T22:00:00.000Z',
      '2026-10-25T23:00:00.000Z',
    );
    expect(
      bucket(
        [allDay],
        'day',
        { from: '2026-10-25', to: '2026-10-25' },
        NOW,
        MADRID_MONDAY,
      )[0].seconds,
    ).toBe(90000);
  });

  it('does not round (raw time only)', () => {
    const short = entry('2026-12-16T08:00:00.000Z', '2026-12-16T08:00:07.000Z');
    expect(
      bucket(
        [short],
        'day',
        { from: '2026-12-16', to: '2026-12-16' },
        NOW,
        MADRID_MONDAY,
      )[0].seconds,
    ).toBe(7);
  });

  it('does not mutate the entries', () => {
    const entries = Object.freeze([
      Object.freeze(
        entry('2026-12-16T08:00:00.000Z', '2026-12-16T09:00:00.000Z'),
      ),
    ]);
    expect(() =>
      bucket(
        entries,
        'week',
        { from: '2026-12-16', to: '2026-12-16' },
        NOW,
        MADRID_MONDAY,
      ),
    ).not.toThrow();
  });

  it('throws RangeError when range.from > range.to', () => {
    expect(() =>
      bucket(
        [],
        'day',
        { from: '2026-12-17', to: '2026-12-16' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toThrow(RangeError);
  });

  it('throws RangeError for an invalid range date', () => {
    expect(() =>
      bucket(
        [],
        'day',
        { from: '2026-02-30', to: '2026-03-02' },
        NOW,
        MADRID_MONDAY,
      ),
    ).toThrow(RangeError);
  });
});

import { durationOf } from './duration';
import { splitByLocalDay } from './split-by-local-day';

const MADRID = 'Europe/Madrid';
const NOW = '2027-01-01T00:00:00.000Z';

function total(slices: readonly { seconds: number }[]): number {
  return slices.reduce((sum, slice) => sum + slice.seconds, 0);
}

describe('splitByLocalDay', () => {
  it('returns one slice equal to an entry within one day', () => {
    const entry = {
      start: '2026-12-16T08:00:00.000Z',
      end: '2026-12-16T09:30:00.000Z',
    };
    expect(splitByLocalDay(entry, MADRID, NOW)).toEqual([
      { day: '2026-12-16', ...entry, seconds: 5400 },
    ]);
  });

  it('splits a Madrid entry 22:00 to 02:00 at local midnight', () => {
    const entry = {
      start: '2026-12-16T21:00:00.000Z', // 22:00 local
      end: '2026-12-17T01:00:00.000Z', // 02:00 local
    };
    expect(splitByLocalDay(entry, MADRID, NOW)).toEqual([
      {
        day: '2026-12-16',
        start: '2026-12-16T21:00:00.000Z',
        end: '2026-12-16T23:00:00.000Z',
        seconds: 7200,
      },
      {
        day: '2026-12-17',
        start: '2026-12-16T23:00:00.000Z',
        end: '2026-12-17T01:00:00.000Z',
        seconds: 7200,
      },
    ]);
  });

  it('splits the same instants differently in another zone', () => {
    const entry = {
      start: '2026-12-16T21:00:00.000Z',
      end: '2026-12-17T01:00:00.000Z',
    };
    // New York: 16:00 to 20:00 on the 16th, a single day.
    expect(splitByLocalDay(entry, 'America/New_York', NOW)).toEqual([
      { day: '2026-12-16', ...entry, seconds: 14400 },
    ]);
  });

  it('returns three slices for an entry over three days; the middle one is the full day', () => {
    const slices = splitByLocalDay(
      {
        start: '2026-12-15T22:00:00.000Z', // 12-15 23:00 local
        end: '2026-12-17T00:00:00.000Z', // 12-17 01:00 local
      },
      MADRID,
      NOW,
    );
    expect(slices.map((s) => [s.day, s.seconds])).toEqual([
      ['2026-12-15', 3600],
      ['2026-12-16', 86400],
      ['2026-12-17', 3600],
    ]);
    expect(slices[1].start).toBe('2026-12-15T23:00:00.000Z');
    expect(slices[1].end).toBe('2026-12-16T23:00:00.000Z');
  });

  it('gives no empty slice when the entry ends exactly at local midnight', () => {
    const entry = {
      start: '2026-12-16T21:00:00.000Z',
      end: '2026-12-16T23:00:00.000Z', // 00:00 local on the 17th
    };
    expect(splitByLocalDay(entry, MADRID, NOW)).toEqual([
      { day: '2026-12-16', ...entry, seconds: 7200 },
    ]);
  });

  it('starts on the new day when the entry starts exactly at local midnight', () => {
    const slices = splitByLocalDay(
      { start: '2026-12-16T23:00:00.000Z', end: '2026-12-17T00:00:00.000Z' },
      MADRID,
      NOW,
    );
    expect(slices.map((s) => [s.day, s.seconds])).toEqual([
      ['2026-12-17', 3600],
    ]);
  });

  it('gives one zero-second slice for a zero-length entry', () => {
    const entry = {
      start: '2026-12-16T23:00:00.000Z',
      end: '2026-12-16T23:00:00.000Z',
    };
    expect(splitByLocalDay(entry, MADRID, NOW)).toEqual([
      { day: '2026-12-17', ...entry, seconds: 0 },
    ]);
  });

  it('gives one zero-second slice on the start day when end is before start', () => {
    expect(
      splitByLocalDay(
        { start: '2026-12-16T10:00:00.000Z', end: '2026-12-16T09:00:00.000Z' },
        MADRID,
        NOW,
      ),
    ).toEqual([
      {
        day: '2026-12-16',
        start: '2026-12-16T10:00:00.000Z',
        end: '2026-12-16T10:00:00.000Z',
        seconds: 0,
      },
    ]);
  });

  it('has a 23-hour day on the Madrid spring-forward date', () => {
    const slices = splitByLocalDay(
      { start: '2026-03-28T12:00:00.000Z', end: '2026-03-30T12:00:00.000Z' },
      MADRID,
      NOW,
    );
    expect(slices.map((s) => [s.day, s.seconds])).toEqual([
      ['2026-03-28', 11 * 3600],
      ['2026-03-29', 82800],
      ['2026-03-30', 14 * 3600],
    ]);
  });

  it('has a 25-hour day on the Madrid fall-back date', () => {
    const slices = splitByLocalDay(
      { start: '2026-10-24T12:00:00.000Z', end: '2026-10-26T12:00:00.000Z' },
      MADRID,
      NOW,
    );
    expect(slices.map((s) => [s.day, s.seconds])).toEqual([
      ['2026-10-24', 10 * 3600],
      ['2026-10-25', 90000],
      ['2026-10-26', 13 * 3600],
    ]);
  });

  it('splits at the first existing second where midnight is skipped (Santiago)', () => {
    const slices = splitByLocalDay(
      { start: '2026-09-06T02:00:00.000Z', end: '2026-09-06T06:00:00.000Z' },
      'America/Santiago',
      NOW,
    );
    expect(slices).toEqual([
      {
        day: '2026-09-05',
        start: '2026-09-06T02:00:00.000Z',
        end: '2026-09-06T04:00:00.000Z',
        seconds: 7200,
      },
      {
        day: '2026-09-06',
        start: '2026-09-06T04:00:00.000Z',
        end: '2026-09-06T06:00:00.000Z',
        seconds: 7200,
      },
    ]);
  });

  it('splits a running entry up to now', () => {
    const slices = splitByLocalDay(
      { start: '2026-12-16T22:00:00.000Z', end: null },
      MADRID,
      '2026-12-17T00:30:00.000Z',
    );
    expect(slices.map((s) => [s.day, s.seconds])).toEqual([
      ['2026-12-16', 3600],
      ['2026-12-17', 5400],
    ]);
    expect(slices[1].end).toBe('2026-12-17T00:30:00.000Z');
  });

  it('gives one zero-second slice for a running entry when now is before start', () => {
    expect(
      splitByLocalDay(
        { start: '2026-12-16T22:00:00.000Z', end: null },
        MADRID,
        '2026-12-16T21:00:00.000Z',
      ),
    ).toEqual([
      {
        day: '2026-12-16',
        start: '2026-12-16T22:00:00.000Z',
        end: '2026-12-16T22:00:00.000Z',
        seconds: 0,
      },
    ]);
  });

  it('writes whole-second timestamps', () => {
    const [slice] = splitByLocalDay(
      { start: '2026-12-16T10:00:00.900Z', end: '2026-12-16T10:00:01.100Z' },
      MADRID,
      NOW,
    );
    expect(slice).toEqual({
      day: '2026-12-16',
      start: '2026-12-16T10:00:00.000Z',
      end: '2026-12-16T10:00:01.000Z',
      seconds: 1,
    });
  });

  it.each([
    ['one day', '2026-12-16T08:00:00.000Z', '2026-12-16T09:30:00.000Z', MADRID],
    [
      'midnight',
      '2026-12-16T21:00:00.000Z',
      '2026-12-17T01:00:00.000Z',
      MADRID,
    ],
    ['ms', '2026-12-16T22:59:59.700Z', '2026-12-16T23:00:00.200Z', MADRID],
    ['spring', '2026-03-27T00:00:00.000Z', '2026-04-02T00:00:00.000Z', MADRID],
    ['fall', '2026-10-20T00:00:00.000Z', '2026-10-28T13:13:13.000Z', MADRID],
    ['running', '2026-12-30T10:00:00.000Z', null, MADRID],
    [
      'santiago',
      '2026-04-01T00:00:00.000Z',
      '2026-09-10T00:00:00.000Z',
      'America/Santiago',
    ],
    ['zero', '2026-12-16T10:00:00.000Z', '2026-12-16T10:00:00.000Z', 'UTC'],
    [
      'backwards',
      '2026-12-16T10:00:00.000Z',
      '2026-12-16T09:00:00.000Z',
      'UTC',
    ],
  ])(
    'sums to durationOf (%s), with contiguous slices',
    (_name, start, end, zone) => {
      const entry = { start, end };
      const slices = splitByLocalDay(entry, zone, NOW);
      expect(total(slices)).toBe(durationOf(entry, NOW));
      for (let i = 1; i < slices.length; i++) {
        expect(slices[i].start).toBe(slices[i - 1].end);
        expect(slices[i].day > slices[i - 1].day).toBe(true);
      }
      expect(slices.every((s) => s.seconds >= 0)).toBe(true);
    },
  );

  it('throws RangeError for an invalid zone', () => {
    expect(() =>
      splitByLocalDay(
        { start: '2026-12-16T10:00:00.000Z', end: '2026-12-16T11:00:00.000Z' },
        'Mars/Base',
        NOW,
      ),
    ).toThrow(RangeError);
  });
});

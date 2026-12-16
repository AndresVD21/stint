import { customRange, presetRange, rangeBounds } from './date-range';

const MADRID_MONDAY = { timezone: 'Europe/Madrid', weekStartsOn: 1 } as const;
const MADRID_SUNDAY = { timezone: 'Europe/Madrid', weekStartsOn: 0 } as const;
const NOW = '2026-12-16T10:00:00Z'; // Wednesday

describe('presetRange', () => {
  it('today is the local day of now', () => {
    expect(presetRange('today', NOW, MADRID_MONDAY)).toEqual({
      from: '2026-12-16',
      to: '2026-12-16',
    });
  });

  it('thisWeek follows weekStartsOn', () => {
    expect(presetRange('thisWeek', NOW, MADRID_MONDAY)).toEqual({
      from: '2026-12-14',
      to: '2026-12-20',
    });
    expect(presetRange('thisWeek', NOW, MADRID_SUNDAY)).toEqual({
      from: '2026-12-13',
      to: '2026-12-19',
    });
  });

  it('thisWeek on the first and last day of the week', () => {
    // Monday 2026-12-14 and Sunday 2026-12-20.
    expect(
      presetRange('thisWeek', '2026-12-14T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(
      presetRange('thisWeek', '2026-12-20T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(
      presetRange('thisWeek', '2026-12-20T10:00:00Z', MADRID_SUNDAY),
    ).toEqual({ from: '2026-12-20', to: '2026-12-26' });
  });

  it('lastWeek is the week before', () => {
    expect(presetRange('lastWeek', NOW, MADRID_MONDAY)).toEqual({
      from: '2026-12-07',
      to: '2026-12-13',
    });
    expect(presetRange('lastWeek', NOW, MADRID_SUNDAY)).toEqual({
      from: '2026-12-06',
      to: '2026-12-12',
    });
  });

  it('weeks cross month and year boundaries', () => {
    expect(
      presetRange('thisWeek', '2027-01-01T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });

  it('thisMonth is the full calendar month', () => {
    expect(presetRange('thisMonth', NOW, MADRID_MONDAY)).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(
      presetRange('thisMonth', '2028-02-10T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(
      presetRange('thisMonth', '2026-02-10T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });

  it('lastMonth wraps January to the previous December', () => {
    expect(
      presetRange('lastMonth', '2026-01-10T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(
      presetRange('lastMonth', '2026-03-31T10:00:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });

  it('uses the local day, not the UTC day', () => {
    const lateUtc = '2026-12-16T23:30:00Z';
    expect(presetRange('today', lateUtc, MADRID_MONDAY)).toEqual({
      from: '2026-12-17',
      to: '2026-12-17',
    });
    expect(
      presetRange('today', lateUtc, {
        timezone: 'America/New_York',
        weekStartsOn: 1,
      }),
    ).toEqual({ from: '2026-12-16', to: '2026-12-16' });
    // 2026-12-31T23:30Z is already January in Madrid.
    expect(
      presetRange('thisMonth', '2026-12-31T23:30:00Z', MADRID_MONDAY),
    ).toEqual({ from: '2027-01-01', to: '2027-01-31' });
  });

  it('throws RangeError for an invalid zone or now', () => {
    expect(() =>
      presetRange('today', NOW, { timezone: 'Mars/Base', weekStartsOn: 1 }),
    ).toThrow(RangeError);
    expect(() => presetRange('today', 'soon', MADRID_MONDAY)).toThrow(
      RangeError,
    );
  });
});

describe('customRange', () => {
  it('returns the range', () => {
    expect(customRange('2026-12-01', '2026-12-16')).toEqual({
      from: '2026-12-01',
      to: '2026-12-16',
    });
  });

  it('accepts a one-day range', () => {
    expect(customRange('2026-12-16', '2026-12-16')).toEqual({
      from: '2026-12-16',
      to: '2026-12-16',
    });
  });

  it('throws RangeError when from > to', () => {
    expect(() => customRange('2026-12-17', '2026-12-16')).toThrow(RangeError);
  });

  it('throws RangeError for invalid dates', () => {
    expect(() => customRange('2026-02-30', '2026-03-01')).toThrow(RangeError);
    expect(() => customRange('2026-03-01', '2026-3-02')).toThrow(RangeError);
  });
});

describe('rangeBounds', () => {
  it('covers a 23-hour local day', () => {
    expect(
      rangeBounds({ from: '2026-03-29', to: '2026-03-29' }, 'Europe/Madrid'),
    ).toEqual({
      start: '2026-03-28T23:00:00.000Z',
      end: '2026-03-29T22:00:00.000Z',
    });
  });

  it('covers several days, half-open', () => {
    expect(
      rangeBounds({ from: '2026-12-14', to: '2026-12-20' }, 'Europe/Madrid'),
    ).toEqual({
      start: '2026-12-13T23:00:00.000Z',
      end: '2026-12-20T23:00:00.000Z',
    });
  });

  it('starts at the first existing second where midnight is skipped', () => {
    expect(
      rangeBounds({ from: '2026-09-06', to: '2026-09-06' }, 'America/Santiago'),
    ).toEqual({
      start: '2026-09-06T04:00:00.000Z',
      end: '2026-09-07T03:00:00.000Z',
    });
  });

  it('throws RangeError for an invalid range or zone', () => {
    expect(() =>
      rangeBounds({ from: '2026-12-17', to: '2026-12-16' }, 'Europe/Madrid'),
    ).toThrow(RangeError);
    expect(() =>
      rangeBounds({ from: '2026-12-16', to: '2026-12-16' }, 'Mars/Base'),
    ).toThrow(RangeError);
  });
});

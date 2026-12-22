import { earlierDay, minutesText, rangeText, timeOfDay } from './format';

describe('format', () => {
  it('shows the time of day in the given zone, with midnight as 00', () => {
    expect(timeOfDay('2026-01-15T14:32:59.000Z', 'UTC')).toBe('14:32');
    expect(timeOfDay('2026-01-15T23:05:00.000Z', 'Europe/Madrid')).toBe(
      '00:05',
    );
  });

  it.each([
    [0, '0 min'],
    [47, '47 min'],
    [120, '2 h'],
    [125, '2 h 5 min'],
  ])('shows %d minutes as %s', (minutes, text) => {
    expect(minutesText(minutes)).toBe(text);
  });

  it('names an earlier day by the local date', () => {
    const day = (instant: string) =>
      earlierDay(instant, 'Europe/Madrid', '2026-10-01');
    expect(day('2026-09-30T22:30:00.000Z')).toBeNull();
    expect(day('2026-09-30T21:30:00.000Z')).toBe('yesterday');
    expect(day('2026-09-05T10:00:00.000Z')).toBe('5 Sep');
  });

  it('starts the range at midnight if the entry began on an earlier day', () => {
    const range = (start: string, end: string | null) =>
      rangeText({ start, end }, 'UTC', '2026-01-15');
    expect(range('2026-01-15T09:05:00.000Z', '2026-01-15T10:47:00.000Z')).toBe(
      '09:05–10:47',
    );
    expect(range('2026-01-14T23:30:00.000Z', null)).toBe('00:00–now');
  });
});

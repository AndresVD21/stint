import { defaultSettings, isValidIdleThreshold } from './settings';

describe('defaultSettings', () => {
  it('returns the first-launch settings for the zone', () => {
    expect(defaultSettings('Europe/Madrid')).toEqual({
      defaultRateCents: 0,
      currency: 'USD',
      weekStartsOn: 1,
      rounding: 'none',
      timezone: 'Europe/Madrid',
      idleThresholdMinutes: 10,
      idleAction: 'stop',
    });
  });

  it('accepts other real zones', () => {
    expect(defaultSettings('America/Santiago').timezone).toBe(
      'America/Santiago',
    );
    expect(defaultSettings('UTC').timezone).toBe('UTC');
  });

  it.each(['Mars/Base', '', 'Not a zone'])(
    'throws RangeError for %j',
    (zone) => {
      expect(() => defaultSettings(zone)).toThrow(RangeError);
    },
  );
});

describe('isValidIdleThreshold', () => {
  it.each([2, 3, 10, 59, 60])('accepts %d', (minutes) => {
    expect(isValidIdleThreshold(minutes)).toBe(true);
  });

  it.each([1, 61, 2.5, 59.9, 0, -2, NaN, Infinity, -Infinity])(
    'rejects %d',
    (minutes) => {
      expect(isValidIdleThreshold(minutes)).toBe(false);
    },
  );

  it('accepts the default threshold', () => {
    expect(
      isValidIdleThreshold(defaultSettings('UTC').idleThresholdMinutes),
    ).toBe(true);
  });
});

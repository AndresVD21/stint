import { defaultSettings } from './settings';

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

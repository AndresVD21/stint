// HANDS-ON E0: exercise spec for DurationPipe.
// Guide: docs/exercises/E0-duration-pipe-and-settings-route.md
// Run: pnpm exec nx run ui:exercise
import { DurationPipe } from './duration.pipe';

describe('DurationPipe (E0)', () => {
  const pipe = new DurationPipe();

  describe('formats whole seconds as h:mm:ss', () => {
    it('formats 6127 seconds as "1:42:07"', () => {
      expect(pipe.transform(6127)).toBe('1:42:07');
    });

    it('pads minutes and seconds to two digits but not hours: 59 seconds is "0:00:59"', () => {
      expect(pipe.transform(59)).toBe('0:00:59');
    });

    it('formats zero as "0:00:00"', () => {
      expect(pipe.transform(0)).toBe('0:00:00');
    });

    it('shows two-digit hours without padding: 36000 seconds is "10:00:00"', () => {
      expect(pipe.transform(36_000)).toBe('10:00:00');
    });

    it('never wraps hours into days: 100 hours is "100:00:00"', () => {
      expect(pipe.transform(360_000)).toBe('100:00:00');
    });
  });

  describe('handles unusual numbers', () => {
    it('floors fractional seconds: 90.9 is "0:01:30"', () => {
      expect(pipe.transform(90.9)).toBe('0:01:30');
    });

    it('treats negative durations as zero: -5 is "0:00:00"', () => {
      expect(pipe.transform(-5)).toBe('0:00:00');
    });
  });

  describe('renders nothing when there is no value', () => {
    it('returns an empty string for null', () => {
      expect(pipe.transform(null)).toBe('');
    });

    it('returns an empty string for undefined', () => {
      expect(pipe.transform(undefined)).toBe('');
    });

    it('returns an empty string for NaN', () => {
      expect(pipe.transform(Number.NaN)).toBe('');
    });
  });

  // Your turn: add one test of your own here for a case you choose
  // (for example a boundary such as 3599 or 3600 seconds).
});

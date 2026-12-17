// roundDuration spec (from exercise E1: docs/exercises/E1-billing-rounding-tdd.md).
import { roundDuration } from './round-duration';

describe('roundDuration (E1)', () => {
  describe("rule 'none'", () => {
    it('returns the seconds unchanged', () => {
      expect(roundDuration(0, 'none')).toBe(0);
      expect(roundDuration(1, 'none')).toBe(1);
      expect(roundDuration(901, 'none')).toBe(901);
      expect(roundDuration(5400, 'none')).toBe(5400);
    });
  });

  describe('rules 6 | 15 | 30: round up to the next multiple of N minutes', () => {
    it('keeps 0 seconds at 0 (15-minute rule)', () => {
      expect(roundDuration(0, 15)).toBe(0);
    });

    it('rounds 1 second up to 6 minutes (360 s)', () => {
      expect(roundDuration(1, 6)).toBe(360);
    });

    it('keeps an exact multiple unchanged: 360 s with the 6-minute rule stays 360', () => {
      expect(roundDuration(360, 6)).toBe(360);
    });

    it('rounds one second past a step up to the next step: 361 s with the 6-minute rule is 720', () => {
      expect(roundDuration(361, 6)).toBe(720);
    });

    it('rounds 15 min 1 s up to 30 minutes (1800 s) with the 15-minute rule', () => {
      expect(roundDuration(901, 15)).toBe(1800);
    });

    it('keeps 90 minutes (5400 s) unchanged with the 30-minute rule', () => {
      expect(roundDuration(5400, 30)).toBe(5400);
    });
  });

  describe('rejects invalid durations with RangeError', () => {
    it("throws for a negative duration, even with rule 'none'", () => {
      expect(() => roundDuration(-1, 'none')).toThrow(RangeError);
    });

    it('throws for a negative duration with a rounding rule', () => {
      expect(() => roundDuration(-60, 15)).toThrow(RangeError);
    });

    it("throws for a non-integer duration, even with rule 'none'", () => {
      expect(() => roundDuration(1.5, 'none')).toThrow(RangeError);
    });

    it('throws for a non-integer duration with a rounding rule', () => {
      expect(() => roundDuration(360.5, 6)).toThrow(RangeError);
    });
  });

  // Edge cases added during the exercise.
  describe('my edge cases', () => {
    describe('for each rule (6, 15, 30): one second below, exactly on, and one second above a step', () => {
      describe('for rule 6: one second below, exactly on, and one second above a step', () => {
        it('for a second below it should send 360', () => {
          expect(roundDuration(359, 6)).toBe(360);
        });
        it('for exactly on it should send 360', () => {
          expect(roundDuration(360, 6)).toBe(360);
        });
        it('for a second above it should send 720', () => {
          expect(roundDuration(361, 6)).toBe(720);
        });
      });
      describe('for rule 15: one second below, exactly on, and one second above a step', () => {
        it('for a second below it should send 900', () => {
          expect(roundDuration(899, 15)).toBe(900);
        });
        it('for exactly on it should send 900', () => {
          expect(roundDuration(900, 15)).toBe(900);
        });
        it('for a second above it should send 1800', () => {
          expect(roundDuration(901, 15)).toBe(1800);
        });
      });
      describe('for rule 30: one second below, exactly on, and one second above a step', () => {
        it('for a second below it should send 1800', () => {
          expect(roundDuration(1799, 30)).toBe(1800);
        });
        it('for exactly on it should send 1800', () => {
          expect(roundDuration(1800, 30)).toBe(1800);
        });
        it('for a second above it should send 3600', () => {
          expect(roundDuration(1801, 30)).toBe(3600);
        });
      });
    });
    describe('throws RangeError for NaN, Infinity and -Infinity', () => {
      it('should throw an error', () => {
        expect(() => roundDuration(NaN, 'none')).toThrow(RangeError);
        expect(() => roundDuration(Infinity, 'none')).toThrow(RangeError);
        expect(() => roundDuration(-Infinity, 'none')).toThrow(RangeError);
      });
    });
    describe('throws RangeError for a duration above Number.MAX_SAFE_INTEGER', () => {
      it('should throw an error', () => {
        expect(() =>
          roundDuration(Number.MAX_SAFE_INTEGER + 1, 'none'),
        ).toThrow(RangeError);
      });
    });
  });
});

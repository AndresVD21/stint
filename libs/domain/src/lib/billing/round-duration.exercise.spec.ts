// Exercise E1 spec: docs/exercises/E1-billing-rounding-tdd.md
// Don't change the given tests. Add your own at the bottom, in "my edge cases".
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

  // Your turn ("Your turn" in the exercise file): replace each it.todo with a
  // real test. Work out the expected values by hand before you write them.
  describe('my edge cases', () => {
    it.todo(
      'for each rule (6, 15, 30): one second below, exactly on, and one second above a step',
    );
    it.todo('throws RangeError for NaN, Infinity and -Infinity');
    it.todo('throws RangeError for a duration above Number.MAX_SAFE_INTEGER');
  });
});

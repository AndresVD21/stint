// billableAmount spec (from exercise E1: docs/exercises/E1-billing-rounding-tdd.md).
import { billableAmount } from './billable-amount';

describe('billableAmount (E1)', () => {
  describe('amount = billed hours x hourly rate, in whole cents', () => {
    it("bills one hour at 100.00/h as 10000 cents (rule 'none')", () => {
      expect(
        billableAmount({ seconds: 3600, rateCents: 10000, rounding: 'none' }),
      ).toBe(10000);
    });

    it('rounds the duration before pricing: 60 s with the 15-minute rule bills 15 minutes (2500 cents at 100.00/h)', () => {
      expect(
        billableAmount({ seconds: 60, rateCents: 10000, rounding: 15 }),
      ).toBe(2500);
    });

    it('gives an exact result when the cents divide evenly: 1200 s at 3333/h is 1111 cents', () => {
      expect(
        billableAmount({ seconds: 1200, rateCents: 3333, rounding: 'none' }),
      ).toBe(1111);
    });

    it('bills 0 cents when the rate is 0', () => {
      expect(
        billableAmount({ seconds: 3600, rateCents: 0, rounding: 'none' }),
      ).toBe(0);
      expect(
        billableAmount({ seconds: 5400, rateCents: 0, rounding: 15 }),
      ).toBe(0);
    });
  });

  describe('rounds to a whole cent, half up', () => {
    it('rounds exactly half a cent up: 1 s at 1800/h (0.5 cent) is 1 cent', () => {
      expect(
        billableAmount({ seconds: 1, rateCents: 1800, rounding: 'none' }),
      ).toBe(1);
    });

    it('rounds just under half a cent down: 1 s at 1799/h is 0 cents', () => {
      expect(
        billableAmount({ seconds: 1, rateCents: 1799, rounding: 'none' }),
      ).toBe(0);
    });
  });

  describe('rejects invalid input with RangeError', () => {
    it('throws for negative seconds', () => {
      expect(() =>
        billableAmount({ seconds: -1, rateCents: 10000, rounding: 'none' }),
      ).toThrow(RangeError);
    });

    it('throws for non-integer seconds', () => {
      expect(() =>
        billableAmount({ seconds: 1.5, rateCents: 10000, rounding: 'none' }),
      ).toThrow(RangeError);
    });

    it('throws for a negative rate', () => {
      expect(() =>
        billableAmount({ seconds: 3600, rateCents: -1, rounding: 'none' }),
      ).toThrow(RangeError);
    });

    it('throws for a non-integer rate', () => {
      expect(() =>
        billableAmount({ seconds: 3600, rateCents: 99.5, rounding: 'none' }),
      ).toThrow(RangeError);
    });

    it('throws when billed seconds x rate is above Number.MAX_SAFE_INTEGER, even though each input is safe', () => {
      // 2 x 2^52 = 2^53, one more than Number.MAX_SAFE_INTEGER (2^53 - 1).
      expect(() =>
        billableAmount({ seconds: 2, rateCents: 2 ** 52, rounding: 'none' }),
      ).toThrow(RangeError);
    });
  });

  // Edge cases added during the exercise.
  describe('my edge cases', () => {
    it('rounds half up on an amount larger than one cent: 9 s at 1000/h (2.5 cents) is 3 cents', () => {
      // 9 x 1000 = 9000 = 2 x 3600 + 1800: exactly half a cent left over, so 2 rounds up to 3.
      expect(
        billableAmount({ seconds: 9, rateCents: 1000, rounding: 'none' }),
      ).toBe(3);
    });

    it('returns the exact half-up amount when billed seconds x rate equals Number.MAX_SAFE_INTEGER', () => {
      // 9007199254740991 = 2501999792983 x 3600 + 2191. 2191 >= 1800, so round up.
      expect(
        billableAmount({
          seconds: 1,
          rateCents: Number.MAX_SAFE_INTEGER,
          rounding: 'none',
        }),
      ).toBe(2501999792984);
    });

    it('throws when rounding pushes billed seconds x rate over the limit, although the raw product is safe', () => {
      // Rule 6 bills 1 s as 360 s. The rate is the smallest whole number above
      // MAX_SAFE_INTEGER / 360 (25019997929836.08...), so 1 x rate is safe but 360 x rate is not.
      const seconds = 1;
      const rateCents = 25_019_997_929_837;
      expect(Number.isSafeInteger(seconds * rateCents)).toBe(true);
      expect(() => billableAmount({ seconds, rateCents, rounding: 6 })).toThrow(
        RangeError,
      );
    });

    describe('throws RangeError for NaN or Infinity in seconds or rate', () => {
      it('throws RangeError for NaN seconds', () => {
        expect(() =>
          billableAmount({ seconds: NaN, rateCents: 10000, rounding: 'none' }),
        ).toThrow(RangeError);
      });

      it('throws RangeError for NaN rate', () => {
        expect(() =>
          billableAmount({ seconds: 1, rateCents: NaN, rounding: 'none' }),
        ).toThrow(RangeError);
      });

      it('throws RangeError for Infinity seconds', () => {
        expect(() =>
          billableAmount({
            seconds: Infinity,
            rateCents: 10000,
            rounding: 'none',
          }),
        ).toThrow(RangeError);
      });

      it('throws RangeError for Infinity rate', () => {
        expect(() =>
          billableAmount({ seconds: 1, rateCents: Infinity, rounding: 'none' }),
        ).toThrow(RangeError);
      });
    });

    it('never bills less with a rounding rule than with rule none', () => {
      // 5000/h = $50/h. Durations: tiny, around the 6-, 15- and 30-minute steps
      // (one below, on, one above), and just over an hour.
      const rateCents = 5000;
      const durations = [
        1, 359, 360, 361, 899, 900, 901, 1799, 1800, 1801, 3601,
      ];
      for (const seconds of durations) {
        const withNone = billableAmount({
          seconds,
          rateCents,
          rounding: 'none',
        });
        for (const rounding of [6, 15, 30] as const) {
          expect(
            billableAmount({ seconds, rateCents, rounding }),
          ).toBeGreaterThanOrEqual(withNone);
        }
      }
    });
  });
});

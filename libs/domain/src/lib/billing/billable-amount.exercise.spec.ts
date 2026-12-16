// Exercise E1 spec: docs/exercises/E1-billing-rounding-tdd.md
// Don't change the given tests. Add your own at the bottom, in "my edge cases".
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

  // Your turn ("Your turn" in the exercise file): replace each it.todo with a
  // real test. Work out the expected values by hand before you write them.
  describe('my edge cases', () => {
    it.todo('rounds half up on an amount larger than one cent');
    it.todo(
      'returns the exact amount when billed seconds x rate equals Number.MAX_SAFE_INTEGER',
    );
    it.todo(
      'throws when rounding pushes billed seconds x rate over the limit, although the raw product is safe',
    );
    it.todo('throws RangeError for NaN or Infinity in seconds or rate');
    it.todo('never bills less with a rounding rule than with rule none');
  });
});

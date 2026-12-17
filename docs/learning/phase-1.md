# Phase 1 — what you learned

Phase 1 has no Angular in it. It built `libs/domain`: plain TypeScript functions for time, billing and idle handling, tested first. Your part was E1 (`roundDuration` + `billableAmount`). The ideas below come back in every later phase, because stores and components call these functions instead of doing the math themselves.

Paths are relative to `libs/domain/src/lib/`. Your exercise comes first.

## 1. Integer money: split into whole cents and a leftover

**Where:** `billing/billable-amount.ts:35-46` (E1).

Money is stored as whole cents, and durations as whole seconds. Multiplying them gives an exact integer (cent-seconds per hour). The only step that can create a fraction is the division by 3600, so the code never takes the fractional result. It splits the product into `wholeCents` (`Math.floor`) and a `leftover` (`%`) and decides from the leftover whether to add one cent. `leftover * 2 >= 3600` compares against "half" without dividing, so no fraction is ever made.

**Older pattern it replaces:** money in floating-point currency units, rounded at the end.

```ts
// Floats: 1.15 * 100 is 114.99999999999999, so this can lose a cent.
const amount = Math.round(hours * ratePerHour * 100) / 100;
const label = amount.toFixed(2);
```

**Pitfall:** units. Each value has exactly one unit (seconds, cents, cent-seconds). Adding, comparing or taking the remainder of values in different units compiles fine and gives nonsense. Writing the unit in a comment next to each `const`, as you did, makes this visible.

## 2. ceil vs floor vs half up

**Where:** `billing/round-duration.ts:27-29` (time rounds **up**), `billing/billable-amount.ts:41-46` (money rounds **half up**).

`Math.ceil` answers "how many blocks do I need?": any part of a 6-, 15- or 30-minute block counts as the whole block (ADR 0004). `Math.floor` answers "how many whole ones fit?", and it's the first half of every split. Half up is not a built-in: it is "the floor, plus one if the leftover is at least half". On non-negative numbers, `Math.round` behaves the same way, but on a float it inherits the float's error.

**Older pattern it replaces:** `toFixed` or `Math.round` everywhere, whatever the business rule.

```ts
(1.005).toFixed(2); // "1.00", because 1.005 is really 1.00499999999999989...
Math.round(2.4); // 2, fine for money, but wrong for "bill the started block" (should be 3)
```

**Pitfall:** using one rounding for both jobs. `ceil` on money bills 2.4 cents as 3, and `floor` on time bills a 7-minute call as 6 minutes.

## 3. Guard clauses and safe integers

**Where:** `billing/round-duration.ts:15-17`, `billing/billable-amount.ts:29-40` (E1).

`Number.isSafeInteger` rejects `1.5`, `NaN`, `±Infinity` and anything above 2^53 − 1 in one call. One more `< 0` check covers negatives. The guard runs before any shortcut (such as `rule === 'none'`), so bad input is rejected on every path. The product is checked after multiplying. That's correct: a safe true product is computed exactly, and an unsafe one comes out as at least 2^53.

**Older pattern it replaces:** type checks that let special numbers through.

```ts
if (typeof seconds !== 'number' || seconds < 0) throw new Error('bad'); // NaN passes: NaN < 0 is false
```

**Pitfall:** `NaN` fails every comparison, so `NaN < 0` is `false` and a guard written only as `x < 0` lets it in. Every total built from that value then becomes `NaN`.

## 4. Test first, with expected values worked out by hand

**Where:** `billing/billable-amount.spec.ts:90-99` (exactly at `MAX_SAFE_INTEGER`) and `:101-110` (rounding pushes over the limit, with a precondition), plus the `my edge cases` blocks in both billing specs.

Red, green, refactor. Write one test, watch it fail, make it pass, then clean up. Exercise specs (`*.exercise.spec.ts`) run only under the `exercise` target until review, then become normal `*.spec.ts` files in CI. A test is only as good as its expected value: work it out from the rule (by hand or with `BigInt`), never from the function's output. Then break the code for a moment and check that the test goes red.

**Older pattern it replaces:** writing tests after the code and pasting in what the code returned (or a snapshot).

```ts
// Written after the fact: whatever the function returns becomes "correct".
expect(billableAmount(input)).toBe(2501999792983); // copied from the output, and wrong
```

**Pitfall:** a test that passes for the wrong reason. Boundary tests only on the _first_ step hid a bug in E1 (see below). A preconditioned test like `expect(Number.isSafeInteger(seconds * rateCents)).toBe(true)` proves _why_ the next assertion should hold.

## 5. Pure domain functions: `now` is an argument

**Where:** `time/duration.ts:10-17`, `timer/timer.ts:83-95`.

Every function that needs the current time takes `now: IsoUtc` as a parameter. It doesn't call `Date.now()`. The same input always gives the same output, so tests need no fake timers, and Phase 2's `CLOCK` injection token can supply `now` in the app. Your billing functions didn't need time at all, which made them the easiest kind to test.

**Older pattern it replaces:** reading the clock inside the logic.

```ts
function durationOf(entry: TimeEntry): number {
  const end = entry.end ? Date.parse(entry.end) : Date.now(); // result changes every call
  return (end - Date.parse(entry.start)) / 1000;
}
```

**Pitfall:** a default parameter like `now = new Date().toISOString()` looks pure but isn't. Every caller that forgets the argument quietly reads the real clock again.

## 6. Time zones and DST with `Intl`, no date library

**Where:** `internal/time-zone.ts:11-30` (cached `Intl.DateTimeFormat`), `:46-70` (`wallSeconds`, `offsetSeconds`), `time/local-date.ts:67-100` (`startOfLocalDay`, including a skipped midnight), `time/split-by-local-day.spec.ts:120-131` (the 23-hour day).

Timestamps are stored in UTC. A "day" exists only in a zone, so local dates come from `Intl.DateTimeFormat(…, { timeZone })`. The zone's offset at an instant is "wall-clock seconds minus epoch seconds". A local day is **not** always 86,400 s: Madrid has a 23-hour day in March and a 25-hour day in October. In `America/Santiago`, midnight doesn't exist on the spring-forward day, so the day starts at the first second that does exist.

**Older pattern it replaces:** a date library plus "add 24 hours".

```ts
const tomorrow = moment.tz(day, zone).add(24, 'hours'); // wrong on DST days
new Date().getTimezoneOffset(); // only the machine's zone, only "now"
```

**Pitfall:** assuming local midnight exists and that each day is 24 hours long. Tests with real zones and real DST dates (Madrid, New York, Santiago) are the only reliable check.

## What tripped you up in E1 (and the lesson)

| What happened                                                                          | Lesson                                                                          |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `seconds % rule` compared seconds with minutes, so `roundDuration(60, 15)` returned 60 | Convert to one unit (`rule * 60`) before comparing                              |
| `return amount + leftover` added cent-seconds to cents                                 | The leftover _decides_, it isn't _added_                                        |
| Dividing first (`product / 3600`), then `amount % 3600`                                | Take the remainder of the integer **product**, not of the already-divided cents |
| `return 1` in the round-up branch                                                      | Half up is "floor or floor + 1", never a constant                               |
| Returning the exact `amount` (0.4997…) in the keep branch                              | The function returns **whole** cents on every path                              |
| MAX test expected value copied from the output (`…983`)                                | Work it out from the rule (`BigInt` quotient and remainder), which gives `…984` |
| All `roundDuration` boundary tests passed while the `% rule` bug was in the code       | Test a later step too, and break the code to check the test can go red          |

## Follow-up exercises (small, on this codebase)

1. **Error messages with values.** `roundDuration` still throws `'Number not valid'` (`billing/round-duration.ts:16`). Change it so the message includes the bad value, then add a test that checks it with `toThrow(/…/)`. Also remove the `seconds === 0` branch and confirm the tests stay green.
2. **Break the one-liner (the guide's Stretch 1).** Find a `product <= Number.MAX_SAFE_INTEGER` where `Math.floor((product + 1800) / 3600)` gives the wrong cent, add it as a test in `billing/billable-amount.spec.ts`, and write one sentence on why your solution still passes.
3. **New York DST.** In `time/split-by-local-day.spec.ts`, add a test like the Madrid ones for `America/New_York`: 2026-03-08 should be 82,800 s and 2026-11-01 should be 90,000 s. Work out the UTC start and end of each local day by hand first (EST is UTC−5, EDT is UTC−4).

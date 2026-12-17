# E1 — `roundDuration` + `billableAmount` (TDD)

**Phase:** 1 · **Time:** ~75 min · **Mode:** Guided
**Concept:** test-driven pure functions, and exact money arithmetic with integers in TypeScript.

## Why this matters in the app

Every money figure in Stint goes through these two functions: the amount next to an entry, the daily total, the report total and the CSV export. If they are off by one cent, a report total won't match the sum of its lines. If they silently accept `-60` seconds or a `NaN` rate, a bad value spreads into every total built from it. ADR 0004 fixes the rules: round the duration **up** per entry, then price it in whole cents, **half up**, with integer arithmetic only.

This exercise has no Angular in it, on purpose. `libs/domain` is plain TypeScript (the lint rules ban Angular, RxJS and Dexie imports there), so stores and components in later phases can call it, and you can test it in milliseconds.

## Concept primer

### A. Test-driven development: red, green, refactor

TDD is a short loop that you repeat for every behaviour:

1. **Red.** Write one test for one behaviour and watch it fail. If you never saw it fail, you don't know that it can.
2. **Green.** Write the simplest code that makes it pass. Hard-coding is allowed at this point. The next test will force you to generalize.
3. **Refactor.** With all tests green, clean up names, remove duplication and simplify. Run the tests again after each change.

In this exercise the first red step is done for you: 22 tests already fail. Don't try to make all of them pass at once. Go **one test at a time**:

```bash
pnpm exec nx run domain:exercise                      # run all E1 tests once
pnpm exec nx run domain:exercise -- -t roundDuration  # only tests whose name matches
cd libs/domain && pnpm exec vitest --mode exercise --watch   # rerun on every save (Ctrl+C to stop)
```

You can also put `it.only(...)` on one test for a moment. Remove it before you commit.

When you write your own tests in "Your turn", a new test sometimes passes right away because your code already handles the case. That is fine, but make sure the test _can_ fail: break the code for a moment (change a `<` to `<=`), watch the test go red, then undo the change.

Docs: [Vitest: filtering tests](https://vitest.dev/guide/filtering) · [`it.todo`](https://vitest.dev/api/#test-todo) · [`toThrow`](https://vitest.dev/api/expect#tothrow)

### B. Pure functions

A pure function's result depends **only on its arguments**, and calling it changes nothing outside it. It doesn't read the clock, a global or storage, and it doesn't mutate its inputs.

```ts
// Impure: the result depends on when you call it.
function isLate(dueAt: string): boolean {
  return Date.now() > Date.parse(dueAt);
}

// Pure: the caller passes the current time in.
function isLateAt(dueAt: string, now: string): boolean {
  return Date.parse(now) > Date.parse(dueAt);
}
```

The pure version takes one line to test and always gives the same answer. That is why the whole domain library takes `now` as an argument (the `CLOCK` token arrives in Phase 2). Your two functions don't need time at all: numbers in, a number out.

### C. Integer money: why floats are dangerous

JavaScript numbers are IEEE 754 doubles. They store binary fractions, and most decimal fractions have no exact binary form:

```ts
0.1 + 0.2; // 0.30000000000000004
1.15 * 100; // 114.99999999999999  -> Math.floor would give 114 cents, not 115
```

Each error is tiny, but money is summed, compared and rounded, and that is exactly where tiny errors turn into a wrong cent. The standard fix, used across Stint, is to **store minor units (cents) as integers**. Adding, subtracting and multiplying integers is exact, as long as the result stays in the safe range (section F).

Division is where fractions come back. An unrelated example: 1000 cents split between 3 people.

```ts
const total = 1000;
const people = 3;
const each = Math.trunc(total / people); // 333  (integer quotient)
const leftover = total % people; //         1    (integer remainder)
// each * people + leftover === total, always. No cent is lost or invented.
```

Quotient plus remainder tells you exactly how much is left over, with no floating-point guess about whether 333.333... is "really" 333.33 or 333.34. Then **you** decide what happens to the leftover, at one place in the code.

Docs (MDN): [Number precision](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number#number_encoding) · [Remainder `%`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Remainder) · [`Math.trunc`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/trunc)

### D. Rounding modes

"Round" means several different things. The same numbers under each mode:

| Mode                          | 2.4 | 2.5 | 2.6 | 3.5 | −2.5 | In JS                 |
| ----------------------------- | --- | --- | --- | --- | ---- | --------------------- |
| floor (toward −∞)             | 2   | 2   | 2   | 3   | −3   | `Math.floor`          |
| ceil (toward +∞, "up")        | 3   | 3   | 3   | 4   | −2   | `Math.ceil`           |
| truncate (toward 0)           | 2   | 2   | 2   | 3   | −2   | `Math.trunc`          |
| half up (ties away from 0)    | 2   | 3   | 3   | 4   | −3   | no built-in           |
| half even ("banker's")        | 2   | 2   | 3   | 4   | −2   | no built-in           |
| `Math.round` (ties toward +∞) | 2   | 3   | 3   | 4   | −2   | `Math.round` (quirky) |

E1 uses **two** of these, in two places. Read the doc comments and ADR 0004 and decide which mode belongs where before you write code:

- the billed **duration** (seconds → a multiple of N minutes),
- the **amount** (a fraction of a cent → a whole cent).

The inputs here are never negative, so "half up" and "ties away from zero" are the same thing for you.

### E. Guarding with `RangeError`

A guard clause checks the input at the top of the function and throws before any work happens. JavaScript has several error types. The domain uses `RangeError` for "this value is the right type but outside the allowed values" (ADR 0002 conventions):

```ts
// Unrelated example: repeat a word n times.
function repeatWord(word: string, times: number): string {
  if (!Number.isInteger(times) || times < 0) {
    throw new RangeError(`times must be a non-negative integer, got ${times}`);
  }
  return Array.from({ length: times }, () => word).join(' ');
}
```

```ts
expect(() => repeatWord('hi', -1)).toThrow(RangeError);
```

Two habits:

- **Guard before any shortcut.** If a function has an early `return` for an easy case, an invalid input must still be rejected first. Some of the given tests check exactly this.
- **Write a useful message.** Include the bad value, so the person debugging sees it right away.

Docs (MDN): [`RangeError`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RangeError) · [`Number.isInteger`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isInteger)

### F. `Number.MAX_SAFE_INTEGER`

A double has 53 bits of precision, so integers are exact only up to `2^53 − 1`:

```ts
Number.MAX_SAFE_INTEGER; // 9007199254740991  (2^53 - 1)
2 ** 53 === 2 ** 53 + 1; // true: past the limit, neighbouring integers collapse
Number.isSafeInteger(2 ** 53); // false
Number.isSafeInteger(1.5); // false
Number.isSafeInteger(NaN); // false
```

Two inputs can each be safe while their **product** is not. Once a result passes the limit, it has already been rounded, and nothing you do afterwards gets the lost digits back. So the contract says: if the product is too large, refuse with `RangeError` instead of returning a quietly wrong number. Any intermediate value you compute (not just the product) has the same limit, which the Stretch section explores.

(`BigInt` gives arbitrary-size integers, for example `10n ** 30n`. It is a valid tool here, but the contract returns a plain `number`, so you would convert back at the end.)

Docs (MDN): [`Number.MAX_SAFE_INTEGER`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER) · [`Number.isSafeInteger`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isSafeInteger) · [`BigInt`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/BigInt)

## Your task

Read [ADR 0004](../adr/0004-billing-arithmetic.md) first (one page). The doc comment above each function is its full specification.

Files:

- `libs/domain/src/lib/billing/round-duration.ts` is marked `// HANDS-ON E1`.
- `libs/domain/src/lib/billing/billable-amount.ts` is marked `// HANDS-ON E1`.
- Specs: `libs/domain/src/lib/billing/round-duration.exercise.spec.ts` and `billable-amount.exercise.spec.ts`. Don't change the given tests. Your own tests go in the `my edge cases` block at the bottom of each file.

Both functions are already exported from `@tt/domain` (`libs/domain/src/index.ts`).

Contract (don't change the signatures):

```ts
// models/settings.ts (exists)
export type RoundingRule = 'none' | 6 | 15 | 30;

// billing/round-duration.ts
export function roundDuration(seconds: Seconds, rule: RoundingRule): Seconds;

// billing/billable-amount.ts
export interface BillableAmountInput {
  readonly seconds: Seconds; // raw duration of one entry, whole seconds, >= 0
  readonly rateCents: Cents; // hourly rate in cents, integer >= 0
  readonly rounding: RoundingRule;
}
export function billableAmount(input: BillableAmountInput): Cents;
```

`Seconds` and `Cents` are plain `number` aliases (`models/primitives.ts`).

Housekeeping:

- Each stub body is `return notImplemented(...)`. Replace it, and delete the `notImplemented` import from that file (lint flags unused imports). Don't delete `internal/not-implemented.ts`: other stubs still use it, and the domain-engineer removes it later.
- Leave the two `// HANDS-ON E1` comment lines at the top. The review removes them when E1 is approved.
- `billableAmount` should **reuse** `roundDuration`, not repeat its logic.

## Acceptance criteria

`roundDuration`, from `round-duration.exercise.spec.ts` (11 tests):

- [ ] `'none'` returns the seconds unchanged (`0`, `1`, `901`, `5400`)
- [ ] `(0, 15)` → `0`
- [ ] `(1, 6)` → `360`
- [ ] `(360, 6)` → `360` (an exact multiple stays)
- [ ] `(361, 6)` → `720`
- [ ] `(901, 15)` → `1800`
- [ ] `(5400, 30)` → `5400`
- [ ] a negative duration throws `RangeError`, with `'none'` (`-1`) and with a rule (`-60, 15`)
- [ ] a non-integer duration throws `RangeError`, with `'none'` (`1.5`) and with a rule (`360.5, 6`)

`billableAmount`, from `billable-amount.exercise.spec.ts` (11 tests):

- [ ] `3600 s` at `10000`/h, `'none'` → `10000`
- [ ] `60 s` at `10000`/h, rule `15` → `2500` (rounding happens before pricing)
- [ ] `1200 s` at `3333`/h, `'none'` → `1111`
- [ ] rate `0` → `0` (with and without rounding)
- [ ] `1 s` at `1800`/h → `1` (exactly half a cent rounds up)
- [ ] `1 s` at `1799`/h → `0` (just under half rounds down)
- [ ] `RangeError` for negative seconds, non-integer seconds, a negative rate, a non-integer rate
- [ ] `RangeError` when `billed × rate` is above `Number.MAX_SAFE_INTEGER` (`2 s` × `2^52`), even though each input is safe

Your own tests (checked in review):

- [ ] Every `it.todo` in both `my edge cases` blocks is replaced by a real, passing test (8 in total, see "Your turn").
- [ ] You saw each of your tests fail at least once (see primer A).

Repo checks:

- [ ] `pnpm exec nx run domain:exercise` shows 30 passed tests and no todos.
- [ ] `pnpm exec nx run-many -t lint test -p domain` is green.

Run:

```bash
pnpm exec nx run domain:exercise
pnpm exec nx run-many -t lint test -p domain   # must stay green
```

## Your turn: your own edge-case tests

The given tests are the minimum. Your job is to find the edges they skip. Each item below is an `it.todo` in the spec. Replace it with a real `it(...)` and **work out the expected value by hand (or with a `BigInt` calculation in the test) before you run it**. An expected value copied from your own function's output proves nothing.

In `round-duration.exercise.spec.ts`:

1. **Step boundaries for every rule.** For `6`, `15` and `30`, test one second below a step, exactly on it and one second above it. Pick a step other than the first one. `it.each` keeps this short ([docs](https://vitest.dev/api/#test-each)).
2. **Not-a-number inputs.** `NaN`, `Infinity` and `-Infinity` are numbers in TypeScript's type system, so the compiler lets them through. Your guard must reject them.
3. **Too large.** A duration above `Number.MAX_SAFE_INTEGER` (for example `2 ** 53`) must throw.

In `billable-amount.exercise.spec.ts`:

4. **Half up on a bigger amount.** The given half-up test is about a single cent. Find inputs where the exact amount is `N.5` cents with `N ≥ 1`, and check that it rounds to `N + 1`.
5. **Exactly at the limit.** Choose inputs where `billed × rate` equals `Number.MAX_SAFE_INTEGER`. The call must **not** throw, and it must return the exact half-up cent value. Compute the expected value with `BigInt` inside the test, or by hand.
6. **Rounding pushes it over the limit.** Choose inputs where the _raw_ `seconds × rate` is safe but the _rounded_ duration × rate is not. It must throw. This proves the limit is checked on the billed duration.
7. **Non-finite input.** `NaN` or `Infinity` as `seconds` or as `rateCents` throws `RangeError`.
8. **Rounding never lowers the amount.** For a handful of durations and a fixed rate, the amount with each rule (`6`, `15`, `30`) is `>=` the amount with `'none'`. A small loop inside one test is fine.

## Hints

### `roundDuration`

<details><summary>Hint 1 — direction</summary>

Three steps, in this order:

1. Reject anything that is not a whole, non-negative, safe number of seconds.
2. Handle `'none'`.
3. For a rule of N minutes, think in **steps** of N minutes: how many whole steps fit in `seconds`, and is anything left over? If something is left over, you need one more step.

Why must step 1 come before step 2? Look at the test names.
</details>

<details><summary>Hint 2 — the API to use</summary>

- `Number.isSafeInteger(x)` is `false` for `1.5`, `NaN`, `±Infinity` and anything above the safe limit. It still accepts negatives, so you need one more check.
- `throw new RangeError(message)`.
- `rule === 'none'` narrows the type: after that check TypeScript knows `rule` is `6 | 15 | 30`, a number of minutes.
- For "round up to a multiple" you can use `Math.ceil` on a quotient, or the remainder operator `%` to see whether anything is left over. Both are exact here. Can you explain why `Math.ceil` is safe on this particular division?

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

About four statements:

1. The guard: if the seconds are not a safe integer, or are below zero, throw a `RangeError` that includes the value.
2. If the rule is `'none'`, return the seconds.
3. A `const` for the step length in seconds (minutes × 60).
4. Return the number of steps, rounded up, times the step length.

`0` needs no special case: zero steps, rounded up, is still zero.
</details>

### `billableAmount`

<details><summary>Hint 1 — direction</summary>

Break the formula into small, checkable stages:

1. Validate the rate. (Do the seconds need their own check here, or does something you call already do it?)
2. Get the billed seconds.
3. Multiply billed seconds by the rate. This product is in "cent-seconds per hour", and it is still an exact integer.
4. Make sure that product is safe. If it isn't, it is already wrong, so refuse.
5. Divide by 3600 **without** leaving integers: you need the whole cents and the leftover, like the 1000-cents-among-3 example in primer C.
6. Decide from the leftover whether to add one more cent.

</details>

<details><summary>Hint 2 — the API to use</summary>

- `Number.isSafeInteger` works on the rate and on the product. Checking the product _after_ multiplying is correct: if the true product is safe, the computed one is exact. If it isn't safe, `isSafeInteger` returns `false`.
- Integer quotient: `Math.trunc(a / b)`. Remainder: `a % b`. For non-negative safe integers, `quotient * b + remainder === a` exactly.
- Half up in integers: you round up when the leftover is **at least half of the divisor**. How can you test "at least half of 3600" without dividing, so no fraction appears?
- Avoid `Math.round(product / 3600)` as the first idea. It may produce the right cents, but you would have to prove that it does for every safe input, and the ADR asks for integer arithmetic.

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

About seven statements:

1. Destructure `seconds`, `rateCents` and `rounding` from the input.
2. Guard the rate (same rule as the seconds guard in `roundDuration`).
3. `billed` = `roundDuration(seconds, rounding)`. This also rejects bad seconds.
4. `product` = `billed * rateCents`.
5. Guard the product against the safe limit.
6. Whole cents = integer quotient of `product` by 3600. Leftover = the remainder.
7. Return the whole cents, plus one when the leftover passes the half-way test from Hint 2.

Watch out for the tempting one-liner `Math.floor((product + 1800) / 3600)`. Read the Stretch section to see why it is not as safe as it looks.
</details>

## Stretch (optional)

1. **Break the one-liner.** `Math.floor((product + 1800) / 3600)` looks like a neat half-up formula. Find a `product <= Number.MAX_SAFE_INTEGER` where it returns the wrong cent. (Hint: what happens to `product + 1800` when `product` is close to the limit? Look at primer F.) Write that case as a test in `my edge cases`, check that your solution passes it, and explain in one sentence why.
2. **A reference check.** Write one test that loops over a few hundred pseudo-random safe inputs (use a fixed seed or a simple formula, not `Math.random`, so a failure can be repeated) and compares `billableAmount` with a `BigInt` version of the same formula written inside the test.

## Compare with (added after review)

Reviewed and approved on 2026-12-17. The exercise specs now run in CI as `libs/domain/src/lib/billing/round-duration.spec.ts` and `libs/domain/src/lib/billing/billable-amount.spec.ts`, and `internal/not-implemented.ts` is gone.

**Solutions shown on request:** the final fix of `billableAmount` (whole cents with `Math.floor`, then `+ 1` from the leftover) and the `billableAmount` edge-case block (the "rounding pushes over the limit" and "never bills less" tests, plus regrouping the existing ones). `roundDuration`, both input guards, the safe-product check, the `leftover * 2 >= 3600` comparison, the `roundDuration` edge cases, the NaN/Infinity tests, the 9 s half-up test and the `MAX_SAFE_INTEGER` expected value are your own.

### Your solution, in short

- **`roundDuration`:** the guard (`!Number.isSafeInteger(seconds) || seconds < 0`) runs before the `'none'` shortcut, so bad input is rejected for every rule. Then the step length in seconds and `Math.ceil` on the number of steps. The `seconds === 0` branch is harmless but never changes the result: `Math.ceil(0 / step)` is already `0`.
- **`billableAmount`:** validates the rate, reuses `roundDuration` (which also validates the seconds), multiplies to cent-seconds, refuses an unsafe product, then splits it into whole cents and a leftover and decides half up with `leftover * 2 >= 3600`. No fraction is ever compared or returned.
- **Your tests:** below / on / above a step for all three rules, `NaN` / `±Infinity` / above the safe limit for both functions, and a hand-computed value exactly at `Number.MAX_SAFE_INTEGER`.

### Alternative A: `roundDuration` with the remainder instead of `Math.ceil`

```ts
const step = rule * 60;
const over = seconds % step;
return over === 0 ? seconds : seconds + (step - over);
```

Trade-offs compared with your version:

- **No division at all.** Everything is `%`, `+` and `-` on integers, so there is nothing to argue about floats. Your `Math.ceil(seconds / step)` is also exact here (the quotient of two safe integers never lands on the wrong side of a whole number), but that takes a sentence of proof.
- **Zero needs no thought.** `0 % step === 0`, so `0` comes back unchanged without a special case, exactly like your `Math.ceil` version (which means your `seconds === 0` branch can go in either style).
- **What it costs.** "How many blocks, rounded up, times the block size" is closer to how a person says the rule, and your version reads that way. The remainder form reads as "pad up to the next multiple", which is one step further from the business sentence.

### Alternative B: `billableAmount` with `BigInt`

```ts
const product = BigInt(roundDuration(seconds, rounding)) * BigInt(rateCents);
if (product > BigInt(Number.MAX_SAFE_INTEGER)) {
  throw new RangeError(
    `billed seconds x rate is above Number.MAX_SAFE_INTEGER`,
  );
}
const wholeCents = product / 3600n; // BigInt division truncates
const leftover = product % 3600n;
return Number(leftover * 2n >= 3600n ? wholeCents + 1n : wholeCents);
```

Trade-offs:

- **Exact by construction.** `BigInt` has no precision limit, so the product is checked _before_ any digit could be lost, and the division needs no `Math.floor`. Nothing in it depends on knowing how doubles behave.
- **What it costs.** Every value is converted twice (`BigInt(...)` in, `Number(...)` out), mixing `bigint` and `number` in one expression is a `TypeError` at runtime, and the result must still fit in a `number`, so the safe-limit check stays anyway. With plain numbers and one guard, your version is simpler and just as exact for every input the contract allows. `BigInt` pays off when amounts can really exceed 2^53 (for example, summing many large invoices in minor units of a currency with no decimals).

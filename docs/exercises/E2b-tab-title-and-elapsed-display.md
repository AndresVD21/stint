# E2b — `TabTitle` and `ElapsedDisplay`

**Phase:** 2 · **Time:** 45–60 min · **Mode:** Guided
**Concept:** `effect` for things outside Angular, `input()` for values a component receives.

You don't need to finish E2a first: the tests use a fake timer.

## What it does for the person using the timer

Ana starts the timer and goes to work in another browser tab. She wants to know two things without going back: is it still running, and for how long?

- **`TabTitle`** puts the answer in the title of the Stint tab: `0:42:07 · Today · Stint`. When the timer stops, the time disappears from the title, so she can also see that it isn't running.
- **`ElapsedDisplay`** shows the digits on the page: the large ones in the timer bar, and the ones at the top of Today on a phone. It exists so that they look and behave the same in both places.

## One morning, step by step

| Time     | What happens                         | Tab title                   | Digits on the page |
| -------- | ------------------------------------ | --------------------------- | ------------------ |
| 08:59:00 | Ana opens Today, nothing runs        | `Today · Stint`             | `0:00:00`, grey    |
| 09:00:00 | She presses Start                    | `0:00:00 · Today · Stint`   | `0:00:00`, dark    |
| 09:42:07 | 2527 seconds later                   | `0:42:07 · Today · Stint`   | `0:42:07`, dark    |
| 09:42:07 | She opens Reports, the timer runs on | `0:42:07 · Reports · Stint` | `0:42:07`, dark    |
| 09:42:08 | The clock ticks                      | `0:42:08 · Reports · Stint` | `0:42:08`, dark    |
| 09:42:08 | She presses Stop                     | `Reports · Stint`           | `0:00:00`, grey    |

Look at 09:00:00 and 08:59:00: the digits are the same, but one is running and the other isn't. So "how many seconds" and "is it running" are two separate facts.

Three things can change the title: the seconds, whether the timer runs, and the page. Nobody calls `TabTitle` when that happens. It has to notice by itself.

Before you go on, say in your own words: what does each of the two pieces show, and to whom? Why does the title need code at all, when the digits only need a template?

## Concept primer

None of these examples is about the timer.

### A. `effect`: keep something outside Angular up to date

A template updates itself when a signal changes. But some things are out of a template's reach: `localStorage`, a canvas, the browser tab. An `effect` is a function that runs once, and again each time a signal it read has changed.

```ts
@Injectable({ providedIn: 'root' })
export class FontSizeSaver {
  constructor() {
    const fontSize = inject(FONT_SIZE); // a token that holds a Signal<number>

    effect(() => {
      localStorage.setItem('font-size', String(fontSize()));
    });
  }
}
```

- **It runs a moment later**, not at the exact time of the change. Three changes in a row can mean a single run with the last value. In a test, `TestBed.tick()` runs the effects that are due.
- **It follows only the signals it really read in its last run.** In `if (on()) { save(size()); }`, `size` isn't followed while `on()` is false. That's fine: when `on` changes, the effect runs again and reads `size`.
- **Read the signal inside the effect.** With `const size = fontSize();` above the effect, the value is read once and never followed.
- Create it in a constructor or field, like `inject()`. Angular stops it when its owner is destroyed.

Nothing above happens until someone injects `FontSizeSaver`. Angular creates a service the first time it is asked for.

### B. When not to use `effect`

Don't use an effect to work out one signal from another:

```ts
// Avoid: for a moment, fullName is wrong. And who else sets it?
effect(() => this.fullName.set(`${this.first()} ${this.last()}`));

// Do: always right.
readonly fullName = computed(() => `${this.first()} ${this.last()}`);
```

| You want to                                   | Use               |
| --------------------------------------------- | ----------------- |
| work out a value from signals                 | `computed`        |
| show a value on the page                      | the template      |
| react to a click                              | the event handler |
| keep something **outside** Angular up to date | `effect`          |

If the body of your effect calls `.set()` on a signal, stop and look for a `computed`.

### C. `input()`: values a component receives

```ts
@Component({
  selector: 'tt-battery',
  template: `{{ percent() }} %`,
})
export class Battery {
  readonly percent = input.required<number>();
  readonly charging = input(false);
}
```

```html
<tt-battery [percent]="level()" [charging]="pluggedIn()" />
```

- An input is a signal that the parent sets, so you read it with `()`. When the parent's value changes, the template updates.
- `input(false)` has a default, so the parent may leave it out. TypeScript works out `boolean` from the default.
- `input.required` has no default. Leaving it out is a build error, and reading it before it is set fails with `NG0950`. Use it when any default would be a lie: a battery with an unknown level is not at 0 %.

You already have examples in `libs/ui/src/lib/icon.ts` and `empty-state.ts`.

### D. `host`: the component's own element

`<tt-battery>` is a real element on the page, the **host**. The template is what goes inside it. Classes and attributes for the element itself go in `host`:

```ts
@Component({
  selector: 'tt-battery',
  host: {
    class: 'inline-block', // fixed
    role: 'meter', // fixed
    '[attr.aria-valuenow]': 'percent()', // follows a signal
    '[attr.title]': 'charging() ? "Charging" : null', // removed when null
  },
  template: `{{ percent() }} %`,
})
```

A key in brackets is an expression, and one without brackets is plain text. An attribute bound to `null` is **removed**. Bound to `false`, it becomes the text `"false"`, and it is still there. CSS that asks "is this attribute present?" would then say yes.

Docs: [Effects](https://angular.dev/guide/signals/effect) (read "When not to use effects") · [Inputs](https://angular.dev/guide/components/inputs) · [Host elements](https://angular.dev/guide/components/host-elements) · [`Title`](https://angular.dev/api/platform-browser/Title)

## Your task

### Part 1: `ElapsedDisplay` (about 20 min)

File: `libs/ui/src/lib/elapsed-display.ts`. How others will use it:

```html
<tt-elapsed-display [seconds]="2527" [running]="true" />
```

- `seconds` is required, `running` is `false` unless given.
- Your `duration` pipe from E0 already formats the digits. Use it.
- The classes are in [`docs/design/components.md`](../design/components.md), section 3 "Elapsed display". Take the ones for the **host**. The size is set where the component is used, not in it.
- `data-running` is on the host only while the timer runs. The dark color depends on it (`data-running:text-ink`).
- `role="timer"` tells screen readers what the digits are. They don't read out every second, and that is right: don't add `aria-live`.
- Delete the stub's constructor when you start.

`tabular-nums` makes every digit equally wide, so the time doesn't wobble as it counts.

### Part 2: `TabTitle` (about 25 min)

File: `apps/web/src/app/tab-title.ts`. It has no public members: injecting it once is enough to start it.

What you may use:

- `TIMER` from `@tt/data-access`: `running()` and `elapsed()`. Its comments are in `libs/data-access/src/lib/timer/timer.ts`.
- `PAGE_TITLE` from `./page-title`: a signal with the page's full title, such as `Today · Stint`. You don't have to add `· Stint`.
- Angular's `Title` service, which sets the title of the tab.
- `DurationPipe` from `@tt/ui`. Outside a template, a pipe is a class with a `transform` method.

The separator is a middle dot with a space on each side: `·`. Copy it from here.

## Work in this order

```bash
pnpm exec nx run ui:exercise -- -t B3          # ElapsedDisplay, one criterion
pnpm exec nx run web:exercise --filter=B1      # TabTitle, one criterion
cd libs/ui && pnpm exec vitest --mode exercise --watch -t B3   # again on every save
```

The two commands differ because `apps/web` uses Angular's own test runner, and the libraries use Vitest directly.

| Step | Criterion                  | Why now                                                                   | About  |
| ---- | -------------------------- | ------------------------------------------------------------------------- | ------ |
| 1    | **B3** the digits          | Two inputs and one line of template                                       | 10 min |
| 2    | **B4** the host            | Same file. Do `role` and the classes first, then `data-running`           | 10 min |
| 3    | **B2** title while stopped | The simplest title: only the page's. Two of its tests need the timer, too | 10 min |
| 4    | **B1** title while running | Now the time in front of it. This finishes B2                             | 15 min |

## Acceptance criteria

- [ ] **B1.** While running, the tab title is `0:42:07 · Today · Stint` and follows `elapsed`.
- [ ] **B2.** When stopped, the title is the page title. Changing page updates it in both states.
- [ ] **B3.** `<tt-elapsed-display [seconds] [running]>` shows the seconds in the format of the `duration` pipe and updates when the input changes. `seconds` is required; `running` defaults to `false`.
- [ ] **B4.** The host has `role="timer"`, tabular mono digits, and `data-running` only while running.

The tests are in `elapsed-display.exercise.spec.ts` and `tab-title.exercise.spec.ts`, next to the code. Before review, these are green:

```bash
pnpm exec nx run ui:exercise     # 13 tests
pnpm exec nx run web:exercise    # 7 tests
pnpm exec nx run-many -t lint test -p ui web
```

### Messages you may see

| Message                                               | What it means                                                                      |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `HANDS-ON E2b: not implemented yet (…)`               | The stub's constructor is still there                                              |
| `NG0303: Can't set value of the 'seconds' input…`     | The component has no input with that name yet                                      |
| `NG0950` in the test "seconds is required"            | That is what the test expects. In other tests: an input was read before it was set |
| `expected 'not set by TabTitle yet' to be …`          | Nothing has set the title. Did your effect run?                                    |
| The first title is right, the next one doesn't change | A signal was read outside the effect, so the effect doesn't follow it              |

## Hints

Open one level at a time.

### `ElapsedDisplay` (B3, B4)

<details><summary>Hint 1 — direction</summary>

The component decides nothing: it receives two values and shows them. Ask for each requirement: is it about what is **inside** the element (template) or about the element **itself** (host)?

</details>

<details><summary>Hint 2 — the API to use</summary>

- Primer C for the inputs. Which one is required?
- `DurationPipe` in the component's `imports`, then `| duration` in the template.
- Primer D for the role, the classes and `data-running`. Two are fixed, and one follows a signal.

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

- The class body is two lines, one per input.
- The template is a single interpolation.
- `host` has three keys: two plain ones and one in brackets. The one in brackets needs an expression with two results: some value while running, and `null` when not. An empty string is enough as the value.

</details>

### `TabTitle` (B1, B2)

<details><summary>Hint 1 — direction</summary>

There are two questions here. **What** should the title say? That is worked out from signals. **Where** does it go? That is outside Angular. Primers A and B have one tool for each.

</details>

<details><summary>Hint 2 — the API to use</summary>

- `inject(...)` for the timer, the page title and `Title`.
- `title.setTitle(text)` inside an `effect`.
- The text itself can be a `computed`, or be worked out inside the effect. Both pass. Which one is easier to read?
- To know whether the timer runs, look at 08:59:00 and 09:00:00 in the table. Which signal tells them apart?

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

- Everything happens in the constructor, or in fields with an empty constructor. There are no methods.
- One text with two cases: if an entry runs, the formatted seconds, the separator and the page title; otherwise the page title alone.
- One effect with one statement: hand that text to `Title`.
- Every signal is called, with `()`, inside the `computed` or the `effect`.

</details>

Still stuck on the same point after two rounds with the tutor? You'll be offered the full solution with a walkthrough. Taking it is fine.

## Last step: connect it to the app

These places are built by the agents during this phase. If one isn't there yet, ask for the review first and connect it later.

1. **Tab title.** In `apps/web/src/app/app.ts`, inject `TabTitle` in the `App` class. You don't need to call anything on it, but without this line the service is never created (primer A). It needs a provider for `PAGE_TITLE`, which comes with the app's title strategy. The tests in `app.spec.ts` create `App`, so they then need providers for `TIMER` and `PAGE_TITLE`, like the ones in `tab-title.exercise.spec.ts`.
2. **Digits.** In the timer bar and in the large digits on Today, replace the `<span>` that uses the `duration` pipe with `<tt-elapsed-display>`. Give it the timer's seconds and whether it runs. Keep the size classes from `components.md` on the element, and drop the ones the component now brings itself. The rows in the Today list keep the pipe.

**What you will see** (`pnpm exec nx serve web`):

- **E2a connected too:** press Start and switch to another browser tab. The Stint tab counts: `0:00:05 · Today · Stint`. In a background tab the browser may slow this down to once a minute, but the time is right whenever it updates. The digits on the page are dark while they count and grey when stopped.
- **E2a not connected yet:** nothing can run, so you see `0:00:00` in grey, and the title changes with the page.

Then set E2b to 🔍 in the [README](README.md) and ask: "angular-tutor, review E2b".

## Stretch (optional)

1. **Count the runs.** Put a `console.log` in your effect. Then set `elapsed` three times in a test before a single `TestBed.tick()`. How many lines do you expect? Remove it afterwards.
2. **Same text, no work.** If you used a `computed` for the text, does the effect run again when the text comes out the same? Try it with `elapsed` changing while nothing runs, and explain the result.

## Compare with (added after review)

Your effect does two things: it works out the text, and it sets the title.

### Alternative: a `computed` for the text, an `effect` only to set it

```ts
private readonly text = computed(() => {
  const page = this.pageTitle();
  if (!this.timer.running()) return page;
  return `${this.duration.transform(this.timer.elapsed())} · ${page}`;
});

constructor() {
  effect(() => this.browserTitle.setTitle(this.text()));
}
```

Trade-offs compared with your version:

- **Each part has one job.** The rule "what should the title say?" is a value you can read and test without touching the browser. The effect is only the last step, which is all an effect should be.
- **No repeated work.** If the text comes out the same, the effect doesn't run again.
- **What it costs.** One more member and one more name, for a rule that fits on one line. Your version has everything in one place, which is easier to follow while the rule is this small. If the title later has to show more, such as the task's name, the `computed` starts to pay off.

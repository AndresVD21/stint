# E2a — `TimerStore`: start, stop and switch the timer

**Phase:** 2 · **Time:** 60–90 min · **Mode:** Guided
**Concept:** state in signals: `signal`, `computed`, `.asReadonly()` and `inject()`.

## What it does for the person using the timer

Ana presses **Start** and sees the digits count. She picks another task, and the first one ends while the second begins. She presses **Stop**, and her time is saved with the right hourly rate.

`TimerStore` is the piece behind those buttons. It has two jobs:

1. **Tell the screen what is going on.** Which entry is running, and for how many seconds?
2. **Carry out the commands.** Start, stop and switch: save the change, then show it.

The timer bar on every page, the Today list and the tab title (E2b) all read from this one object, so they can't disagree.

## One morning, step by step

Ana's default rate is 50.00 an hour. Her project Website has its own rate, 80.00. "Admin" is a general task, without a project. "Homepage" is a task in Website.

| Time     | What happens                        | What is saved                                                                       | `running()` | `elapsed()` |
| -------- | ----------------------------------- | ----------------------------------------------------------------------------------- | ----------- | ----------- |
| 08:59:00 | The app is open, nothing runs       | nothing                                                                             | `null`      | `0`         |
| 09:00:00 | She presses Start with Admin        | entry 1: starts 09:00:00, no end                                                    | entry 1     | `0`         |
| 09:00:01 | The clock ticks                     | **nothing**                                                                         | entry 1     | `1`         |
| 09:42:07 | The clock has ticked for 42 min 7 s | nothing                                                                             | entry 1     | `2527`      |
| 09:42:07 | She picks Homepage                  | entry 1: ends 09:42:07, `'switch'`, rate `5000`<br>entry 2: starts 09:42:07, no end | entry 2     | `0`         |
| 11:12:07 | She has worked for 1 h 30 min       | nothing                                                                             | entry 2     | `5400`      |
| 11:12:07 | She presses Stop                    | entry 2: ends 11:12:07, `'manual'`, rate `8000`                                     | `null`      | `0`         |

Three things to notice:

- **Passing time saves nothing.** An entry only stores when it started. The seconds are worked out from the start and the current time: 09:42:07 − 09:00:00 = 2527 s.
- **Switching saves two entries together.** If only the first were saved, Ana's new task would be lost. If only the second were saved, two timers would run.
- **The rate is copied when an entry ends** (in cents). If Ana raises her price next month, this morning's work keeps its old price.

### The same morning with two tabs

At 14:00 Ana starts Homepage in tab A. Tab B has been in the background and hasn't heard about it, so its `running()` is still `null`. At 14:20 she presses Start in tab B.

- If tab B trusted its own `running()`, it would only save a new entry. Homepage would never get an end, and two timers would run.
- What must happen: tab B finds out that Homepage runs, ends it at 14:20 with `'switch'`, and starts the new entry.

So **the screen can be out of date, but the database can't**. That is why the database has the last word, and why the gate in section E below exists.

Before you go on, answer in your own words: what are the two jobs of `TimerStore`, and why can't `stop()` just look at `running()`? If either is unclear, ask the tutor first. The code is much easier once these are clear.

## Concept primer

None of these examples is about the timer. Try to predict each result before you read the comment.

### A. `signal`: a value that tells others when it changes

```ts
const target = signal(20); // a thermostat set to 20 °C
target(); // 20: call it to read it
target.set(22);
target.update((t) => t + 1); // 23
```

Whatever reads a signal inside a template, a `computed` or an `effect` is remembered as a reader. When the value changes, Angular updates only those readers.

Replace objects, don't change them in place: `user.set({ ...user(), name: 'Bo' })`. If you mutate the object, the signal still holds the same object and tells nobody.

### B. `computed`: a value worked out from other signals

```ts
const price = signal(10);
const amount = signal(3);
const total = computed(() => price() * amount());
total(); // 30
amount.set(4);
total(); // 40, and nobody had to update it
```

- Angular remembers which signals the function read. It runs again only after one of them changes.
- It can't notice anything that isn't a signal. `computed(() => Date.now())` runs once and then returns the same number forever.
- A `computed` has no `set()`. If you can work a value out, don't store it: a stored copy can get out of step.

### C. `.asReadonly()`: look, don't touch

```ts
class Thermostat {
  private readonly _target = signal(20);
  readonly target = this._target.asReadonly();

  warmer(): void {
    this._target.update((t) => Math.min(t + 1, 25)); // the rule lives here
  }
}
```

Anyone can read `thermostat.target()`, but only the class can change it, so nobody gets around the 25 °C limit. Your app already does this in `apps/web/src/app/theme.ts`.

The type `Signal<number>` alone isn't enough. It hides `set()` from TypeScript, but the method is still there when the app runs.

### D. `inject()`: ask for what you need

A class doesn't build its helpers. It asks for them, and someone else decides which one it gets.

```ts
interface Printer {
  print(text: string): void;
}
const PRINTER = new InjectionToken<Printer>('PRINTER');

@Injectable({ providedIn: 'root' })
class Receipts {
  private readonly printer = inject(PRINTER);
}
```

`PRINTER` is a **token**: a name for "some printer". An interface disappears when TypeScript is compiled, so Angular needs a real object to look things up by. The app provides a real printer, and a test provides a fake one:

```ts
TestBed.configureTestingModule({
  providers: [{ provide: PRINTER, useValue: fakePrinter }],
});
```

Call `inject()` in a field or in the constructor. Later, for example inside a method, it fails with `NG0203`.

This is how the tests can make 42 minutes pass at once: they provide a `FakeClock` for the `CLOCK` token.

### E. The gate: `change(decide)`

In plain words, you tell the gate: _"Look at what is really stored now, let me decide what to save, and save it all in one go."_

Picture a theatre with two ticket windows and one seat left. Each clerk remembers one free seat from a minute ago. If both sell from memory, two people get the same seat. So a clerk doesn't say "sell seat 12". They hand over an instruction: "open the book; if seat 12 is still free, write my customer in". Only one person can have the book open at a time.

```ts
// Unrelated example with the same idea.
await book.change((stored) =>
  stored.freeSeats.includes(12) ? [{ seat: 12, soldTo: 'Bo' }] : [],
);
```

You write the instruction, `decide`. The gate runs it at the right moment:

1. The gate opens a transaction: other tabs have to wait.
2. It reads what is stored and calls your `decide` with it.
3. `decide` returns the entries to save, new or changed. An empty array means "change nothing".
4. The gate saves all of them, or none if anything goes wrong.
5. The promise resolves to the entry that runs **afterwards**, or `null`. If saving failed, it rejects.

Two rules for `decide`:

- **Use the state it receives**, not your signals. The signals are the clerk's memory, and the state is the book.
- **No `async` or `await` inside.** The transaction would close while you wait.

Read the real contract now: `libs/data-access/src/lib/timer/timer-gate.ts` (one page). `TimerState` shows what `decide` receives.

Docs: [Signals](https://angular.dev/guide/signals) · [Dependency injection](https://angular.dev/guide/di) · [Providers and tokens](https://angular.dev/guide/di/defining-dependency-providers) · [ADR 0007](../adr/0007-timer-writes-one-gate.md), the decision behind the gate

## Your task

File: `libs/data-access/src/lib/timer/timer-store.ts`, marked `// HANDS-ON E2a`. It is already exported from `@tt/data-access`, and nothing uses it yet.

Contract (don't change it; the full text is in `timer.ts` next to it):

```ts
class TimerStore implements Timer {
  readonly running: Signal<TimeEntry | null>;
  readonly elapsed: Signal<Seconds>;
  start(next?: NewEntryInput): Promise<void>;
  stop(): Promise<void>;
  switch(next: NewEntryInput): Promise<void>;
  sync(running: TimeEntry | null): void;
}
```

What you may use: `CLOCK`, `TIMER_GATE`, and functions from `@tt/domain`. Nothing about Dexie, idle detection or other tabs.

- **Don't write business rules here.** Ending an entry, choosing its rate and measuring a duration already exist in `libs/domain/src/lib/timer/` and `libs/domain/src/lib/time/`. Read their doc comments and call them.
- **`CLOCK` tells the time in two ways**, `now()` and `read()`. Read the comments in `libs/data-access/src/lib/time/clock.ts` and decide which one each part needs.
- `sync` is how the rest of the app tells your store: "the stored entry changed, show this one". It is already saved.

## Work in this order

One criterion at a time. Run only its tests, make them pass, then take the next.

```bash
pnpm exec nx run data-access:exercise -- -t A1     # only criterion A1
pnpm exec nx run data-access:exercise              # all of them
cd libs/data-access && pnpm exec vitest --mode exercise --watch -t A1   # again on every save
```

| Step | Criterion                    | Why now                                                                              | About  |
| ---- | ---------------------------- | ------------------------------------------------------------------------------------ | ------ |
| 1    | **A1** at first              | The two signals. Until they exist, every test fails with "not implemented (running)" | 10 min |
| 2    | **A9** `sync`                | The simplest way to change `running`: no gate, no saving                             | 5 min  |
| 3    | **A3** `elapsed`             | Now something runs, so you can measure it                                            | 10 min |
| 4    | **A2** `start`               | Your first `change(decide)`. Reread primer E first                                   | 15 min |
| 5    | **A4** `start` while running | Same method, one more case                                                           | 10 min |
| 6    | **A5** `stop`                | Same pattern with another decision                                                   | 10 min |
| 7    | **A6** `switch`              | Almost `start`. What is the one difference?                                          | 5 min  |
| 8    | **A7** another tab           | A check. If it fails, one of your decisions uses the screen instead of the database  | 5 min  |
| 9    | **A8** the save fails        | A check. If it fails, look at the order: what happens first, saving or showing?      | 5 min  |

Steps 8 and 9 may pass right away. Then break your code for a moment to see them fail, and undo it.

The stub calls a small helper, `notImplementedYet`. Replace each call with your code, and delete the helper when nothing uses it.

## Acceptance criteria

- [ ] **A1.** At first `running()` is `null` and `elapsed()` is `0`. Neither can be set from outside.
- [ ] **A2.** `start()` saves one unassigned entry that starts at the clock's exact time; `running()` is that entry.
- [ ] **A3.** `elapsed()` follows the clock's ticks in whole seconds and is never negative.
- [ ] **A4.** `start(next)` while an entry runs saves both the ended entry (`'switch'`) and the new one in a single `change` call.
- [ ] **A5.** `stop()` saves the entry with `'manual'` and its rate snapshot; `running()` is `null`. With nothing running it saves nothing.
- [ ] **A6.** `switch(next)` does what `start(next)` does, but saves nothing if nothing is running.
- [ ] **A7.** When the stored state differs from the signal (another tab), the stored state wins.
- [ ] **A8.** If the gate rejects, the command rejects and the signals don't change.
- [ ] **A9.** `sync(entry)` and `sync(null)` update `running` and `elapsed` without saving.

The tests are in `timer-store.exercise.spec.ts`, next to the store. Before review, these are green:

```bash
pnpm exec nx run data-access:exercise   # 31 tests
pnpm exec nx lint data-access
```

### Messages you may see

| Message                                         | What it means                                               |
| ----------------------------------------------- | ----------------------------------------------------------- |
| `HANDS-ON E2a: not implemented yet (stop)`      | You haven't written that member yet                         |
| `NG0203: inject() must be called from…`         | `inject()` was called too late, see primer D                |
| `FakeTimerGate: only one entry can run…`        | You saved a new entry without ending the stored one         |
| `FakeTimerGate: decide must return an array…`   | `decide` returned nothing, a single entry, or a promise     |
| `Cannot read properties of null (reading 'id')` | There is a `null` inside the array you returned to the gate |

## Hints

Open one level at a time.

### The signals (A1, A3, A9)

<details><summary>Hint 1 — direction</summary>

Sort the two values: which one must you **remember**, and which can you **work out**? Look at the table of Ana's morning. What did the clock ticks save?

</details>

<details><summary>Hint 2 — the API to use</summary>

- `running` is remembered: primers A and C.
- `elapsed` is worked out: primer B. For it to follow the ticks, it has to read a signal that changes on every tick. Which part of `CLOCK` is a signal?
- The domain already has a function that measures an entry and never goes below zero: `durationOf`.

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

- Two private fields for what you inject.
- A private writable signal that holds the entry or `null`, and the public read-only view of it.
- `elapsed` has two cases: nothing runs, or an entry runs. In the second case, give the domain function the entry and the last tick.
- `sync` is one statement.

Fields are created from top to bottom, so a field must come after the ones it uses.

</details>

### The commands (A2, A4–A8)

<details><summary>Hint 1 — direction</summary>

Every command follows the same three steps: ask the gate for a change, wait for its answer, show the answer. Only the decision in the middle differs.

Say each decision as a sentence before you write it: "If something is stored as running, then … Otherwise …".

</details>

<details><summary>Hint 2 — the API to use</summary>

- `startTimer` handles both cases of `start`: with and without a running entry. Look at what it returns, and at what may be `null` in it.
- `stopEntry` ends one entry. Its last argument needs the settings and the project; `TimerState` has both.
- `createId()` makes the new entry's id.
- For times that are saved, use the clock's exact time.
- Reread step 5 in primer E: the gate tells you what runs afterwards.

</details>

<details><summary>Hint 3 — the shape of the solution (no full code)</summary>

- An `async` method that awaits the gate, then puts the gate's answer into your private signal. If the gate rejects, the `await` throws and the line after it never runs. No `try`/`catch` needed.
- `start`: call the domain function inside `decide` with the **stored** running entry, then return one or two entries, depending on whether one was stopped.
- `stop`: return the ended entry, or an empty array when nothing is stored as running.
- `switch`: the same decision as `start`, with one check before it. If you copied the code, move the shared part to a private method.
- `next` is optional in `start`. An empty object is a valid `NewEntryInput`.

</details>

Still stuck on the same point after two rounds with the tutor? You'll be offered the full solution with a walkthrough. Taking it is fine.

## Last step: connect it to the app

Until now the app has used `PendingTimer`, a stand-in that never runs. In `apps/web/src/app/app.config.ts`, find the provider for `TIMER` and replace `PendingTimer` with `TimerStore` (the import too). Change only the class; keep the rest of the line.

This is primer D at work: everything that asks for `TIMER` now gets your store, and none of that code changes.

> No `TIMER` line in `app.config.ts` yet? Then the agents haven't finished that part. Ask for the review anyway, and connect it once the line is there.

**What you will see** (`pnpm exec nx serve web`), once the timer bar and Today screen are built:

1. Press Start: the digits count.
2. Reload the page: the timer still runs, with the right time. The start was saved, and the seconds are worked out again.
3. Pick another task: the first entry appears in Today with its end time, and the digits begin again at `0:00:00`.
4. Press Stop: the digits go back to `0:00:00`.
5. Open a second tab, start in one and stop in the other: there is never more than one timer.

Then set E2a to 🔍 in the [README](README.md) and ask: "angular-tutor, review E2a".

## Stretch (optional)

1. **A test of your own.** Replay Ana's morning from the table in one test: start, switch, stop, and check what each of the three commands saved, with times and rates. Work out the numbers from the table, not from your code's output.
2. **A double click.** What happens if `start()` is called twice without waiting for the first? Predict it, then write a test. Is the result acceptable for Ana?

## Compare with (added after review)

Your version changes `running` in two places: each command shows the gate's answer, and `sync` shows changes that come from elsewhere.

### Alternative: only `sync` changes the screen

```ts
async stop(): Promise<void> {
  await this.gate.change((state) => this.endRunning(state));
  // Nothing else. The app watches the database and calls sync() with the new state.
}
```

The app already watches the stored entry, so that other tabs stay up to date. A command could save and leave the showing to that.

Trade-offs compared with your version:

- **One way in.** `running` changes in a single place, for your own commands and for other tabs alike. There is less to keep consistent.
- **What it costs.** After `await store.start()`, `running()` may still be `null` until the database reports the change. Ana could see a short delay after pressing Start, and code that reads `running()` right after a command would get the old entry. The store also stops being correct by itself: without something that calls `sync`, the screen never changes.

Your version shows the saved entry as soon as the command finishes, and `sync` with the same entry afterwards does no harm. For a button that people expect to react at once, that is the better choice.

# Phase 2 — what you learned

Phase 2 made Stint useful: Ana presses Start, sees the time count, and time away from the computer isn't billed. You wrote the center of it: `TimerStore` (E2a), and `TabTitle` and `ElapsedDisplay` (E2b). The ideas below are the core of modern Angular, and every later phase uses them.

Your code comes first. Sections 7 and 8 are about code the agents wrote.

## 1. `signal` and `.asReadonly()`: state with one owner

**Where:** `libs/data-access/src/lib/timer/timer-store.ts:27-28` (E2a).

A signal holds a value and tells its readers when the value changes. `_running` is the writable one, and it is private. `running` is the version everyone else gets: it can be read, but it has no `set()`. So the only way to change the timer is through `start`, `stop`, `switch` and `sync`.

**Older pattern it replaces:** a `BehaviorSubject` in a service.

```ts
private readonly runningSubject = new BehaviorSubject<TimeEntry | null>(null);
readonly running$ = this.runningSubject.asObservable();
// Every reader needs the async pipe, or a subscription that it must end itself.
```

**Pitfall:** `readonly` on a field only stops someone from replacing the signal, and the type `Signal<T>` only hides `set()` from TypeScript. `private` and `.asReadonly()` are what protect the value.

## 2. `computed`: work it out, don't store it

**Where:** `timer-store.ts:30-36` (`elapsed`), `apps/web/src/app/tab-title.ts:19-23` (`text`).

`elapsed` isn't saved anywhere. It is worked out from the running entry and the last tick of the clock, and Angular works it out again when either changes. That's why the time is right after a reload: only the start was saved. `text` does the same for the tab's title.

**Older pattern it replaces:** a counter that is updated by hand.

```ts
this.interval = setInterval(() => this.elapsed++, 1000);
// Wrong after a reload, after sleep, and in a background tab, where timers slow down.
```

**Pitfall:** a `computed` only follows signals. `clock.now()` is a signal, so `elapsed` follows it. `clock.read()` is a plain method, so a `computed` that used it would keep showing an old time.

## 3. `effect`: only for what is outside Angular

**Where:** `tab-title.ts:25-27` (E2b).

No template in this app draws the browser tab's title, so code has to push the text there. An effect runs once, and again after a signal it read has changed. Yours is one line, because the `computed` decides **what** the title says and the effect only **puts it there**.

**Older pattern it replaces:** subscribing to every source and remembering to clean up.

```ts
combineLatest([this.running$, this.elapsed$, this.pageTitle$])
  .pipe(takeUntil(this.destroyed$))
  .subscribe(([running, elapsed, page]) => this.title.setTitle(/* ... */));
```

**Pitfall:** two of them. A signal read **outside** the effect is read once and never followed. And an effect that calls `.set()` on another signal is usually a `computed` in disguise.

## 4. `inject()`, tokens and providers: ask, don't build

**Where:** `timer-store.ts:38-39`, `apps/web/src/app/app.config.ts:18`, `apps/web/src/app/app.ts:29`.

`TimerStore` asks for "a clock" and "a gate" by their tokens. The app provides the real ones. The tests provide fakes, which is how 42 minutes can pass in a millisecond. Connecting your store took one line, `{ provide: TIMER, useExisting: TimerStore }`, and nothing that uses `TIMER` had to change.

**Older pattern it replaces:** constructor parameters, with `@Inject` for tokens.

```ts
constructor(
  @Inject(CLOCK) private readonly clock: Clock,
  @Inject(TIMER_GATE) private readonly gate: TimerGate,
) {}
```

**Pitfall:** a provider is only a recipe. With `providers: [TabTitle]` and no `inject(TabTitle)`, nobody asks for the service, so it is never created and its effect never runs.

## 5. `input()` and `host`: a component that only shows

**Where:** `libs/ui/src/lib/elapsed-display.ts:13-18` (`host`) and `:27-28` (inputs) (E2b).

An input is a signal that the parent sets. `seconds` is required, because any default would be a made-up time. `running` has a safe default, `false`. `host` sets classes and attributes on the component's own element, while the template is what goes inside it.

**Older pattern it replaces:** `@Input()` with `ngOnChanges`, and `@HostBinding`.

```ts
@Input() seconds = 0; // forgetting it shows 0:00:00, and nobody notices
@HostBinding('attr.data-running') get data() { return this.running ? '' : null; }
```

**Pitfall:** `data-running:text-ink` applies when the attribute is **present**, whatever its value. `"false"` still counts as present, so bind it to `null` to remove it.

## 6. The database decides, the screen follows

**Where:** `timer-store.ts:52-83` (the commands), `libs/data-access/src/lib/timer/database-timer-gate.ts:13-28` (the gate).

This one isn't about Angular, and it was the hardest idea in the phase. Another tab may have changed the timer, so a signal can be out of date. Each command gives the gate a function. The gate reads what is stored, asks the function what to save, and saves it, all in one transaction. The signal changes only after that worked.

**Older pattern it replaces:** check, then save, in separate steps.

```ts
if (this.running()) {
  await this.save(stopped); // another tab may have switched in the meantime
}
await this.save(started);
```

**Pitfall:** using `this.running()` inside `decide`. It works in every test with one tab, and it fails for the person who has two.

## 7. `linkedSignal`: a value that follows, but can also be set

**Where:** `libs/feature-timer/src/lib/timer-bar.ts:73` (the task in the picker), `apps/web/src/app/settings/settings-page.ts:91` (the idle limit).

The picker shows the running task, but Ana can also choose another one before she presses Start. A `computed` can't be set, and a plain `signal` doesn't follow the timer. A `linkedSignal` does both: it can be set, and it starts again from its source when the source changes. You'll use it yourself in E4.

**Older pattern it replaces:** copying a value in `ngOnChanges`, or in an effect that calls `.set()`.

**Pitfall:** what the user typed is replaced when the source changes. Sometimes that's right, and sometimes it loses their work, so decide it on purpose.

## 8. `toSignal`: from events to signals

**Where:** `libs/data-access/src/lib/storage/watch-signal.ts:17` (stored data), `libs/data-access/src/lib/activity/browser-activity-monitor.ts:37` (idle detection).

Dexie and the browser report changes as streams of events. `toSignal` subscribes, keeps the latest value in a signal, and unsubscribes when its owner is destroyed. After that, stores and templates don't need to know where the value came from.

**Older pattern it replaces:** `subscribe()` in `ngOnInit`, copying into a field, and `unsubscribe()` in `ngOnDestroy`.

**Pitfall:** a stream may not have a value yet. Without an `initialValue`, the signal is `undefined` at first, and the screen has to handle that. This is how "Nothing tracked today" once flashed before the entries had loaded.

## What tripped you up (and the lesson)

| What happened                                                                    | Lesson                                                                                |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Annotating `_running` as `Signal<...>` hid `asReadonly()`                        | `signal()` gives a `WritableSignal`. Let TypeScript work out the type                 |
| Two A3 tests passed with `now() - read()`, which didn't use the entry            | A green test can be luck. You noticed, and asked why: keep doing that                 |
| Every new entry had `id: ''`                                                     | The gate matches entries by id, so each one needs its own                             |
| Calling `stopEntry` on an entry that `startTimer` had already ended              | Domain functions work out entries. Only what `decide` returns is saved                |
| The digits were hidden while nothing ran                                         | `running` changes how the digits look, not whether they show                          |
| `text-ink` was the attribute's value, and the class was gone. All tests passed   | Tests check what they ask about, not the color. Look at the screen too                |
| The title code went into `ElapsedDisplay`, with a different `PageTitle` imported | One job per class. When a type looks odd, check which file the import comes from      |
| `TabTitle` in `imports`, then in `providers`                                     | `imports` is for the template, `providers` is a recipe, `inject()` creates the object |

## Follow-up exercises (small, on this codebase)

1. **Finish `TimerStore`.** `startNewTimer` (`timer-store.ts:41`) can be seen by every class that injects the store. Give it the same protection as the clock, and give it a return type. Then make `sync` (`:85`) one statement. The tests should stay green.
2. **Replay Ana's morning.** In `timer-store.spec.ts`, write one test for the whole table in the E2a guide: start, switch, stop, with the times and rates each command saved. Take the numbers from the table, not from your code's output.
3. **Press Start twice.** What happens if `start()` is called twice without waiting for the first? Write down your prediction, then test it. Is the result acceptable for Ana?

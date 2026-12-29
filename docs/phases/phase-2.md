# Phase 2 — Timer + idle auto-stop (MVP)

**Goal:** start, stop and switch a timer that survives reloads and never counts idle time.
**Status:** approved 2026-12-22.
**Decisions:** [ADR 0007](../adr/0007-timer-writes-one-gate.md) timer writes, [ADR 0008](../adr/0008-away-notice.md) away notice, [ADR 0009](../adr/0009-general-tasks.md) general tasks. Idle end rules: [ADR 0005](../adr/0005-idle-end-rules.md).

## Decisions

1. **General tasks** (ADR 0009). A task can exist without a project. The picker creates one when you type a new name. It bills at the default rate.
2. **"Ask" never counts time by itself** (ADR 0008). The entry is saved as ended at once. The question waits for an answer, even after a restart.
3. **Assigning later uses the project's rate.** Assigning a stopped, unassigned entry to a task in a project gives it that project's current rate. With a general task it keeps its saved default rate.
4. **Picking a task while an unassigned timer runs assigns it.** If the running entry already has a task or project, picking another task switches (stop + start).
5. **No mockups first.** The designer writes `components.md` from the brief and "Screens" below.

**Unassigned** means neither task nor project.

## Scope

**In:** `CLOCK`; `TimerStore` (E2a); Dexie storage; timer bar with task picker and shortcuts; creating general tasks; Today list with total; assigning a task to an unassigned entry; tab title and `ElapsedDisplay` (E2b); activity monitor; recovery on startup; away banner; settings for idle threshold and action.
**Out:** creating projects or tasks inside them, renaming, archiving or moving tasks (Phase 3); editing, deleting or adding entries by hand (Phase 4); amounts and other settings (Phase 5); offline install, turning shortcuts off (Phase 7).

## Technical choices

1. **Every timer write is one database transaction** that reads the current state first. A unique index allows one running row. Two tabs can't corrupt data; a stale tab corrects itself. Instant sync between tabs is not promised in this phase.
2. **Clock moved backwards:** `startTimer` keeps its current behaviour. The old entry ends at its own start (zero length) and the new one starts at the real `now`. Nothing overlaps and nothing is negative. This needs a test, not new code.
3. **Background throttling:** Chrome runs timers in a hidden tab as rarely as once a minute. The idle threshold is therefore limited to **2–60 minutes**, so a throttled tick can't reach it. `IdleDetector` itself needs at least 1 minute.
4. **Check the gap first.** After waking, a "locked" event or a click can arrive before the next tick. The monitor compares the time with its last tick before it handles any event, so sleep is never counted by accident.
5. **Shortcuts:** `S` starts or stops, `⌘K` / `Ctrl+K` opens the picker. **`Space` is not a shortcut:** it presses the focused button and scrolls the page.
6. **Selection:** the picker is one list, general tasks first, then grouped by project. Its `linkedSignal` follows the running entry's task and keeps the last one after a stop.
7. **The Today route loads `TimerPage` statically.** The shell now imports the timer bar from the same library, and the Nx boundary rule forbids static imports of a library that is also lazy-loaded.
8. **New packages:** `dexie`; for tests, `fake-indexeddb` and `@axe-core/playwright`. `IdleDetector` types are written by hand in `libs/data-access`, because TypeScript has none.

## Contracts

These exist as types and stubs, exported from each `index.ts`. The doc comments there are the full behaviour. Signatures are fixed; internals belong to the owner.

### `@tt/domain`

Changed: `Task.projectId?` and `NewTaskInput.projectId?`. `createTask` leaves the key out for a general task and still rejects a blank `projectId`. `startTimer` accepts a `taskId` without a `projectId`.

```ts
export const IDLE_THRESHOLD_MIN_MINUTES = 2;
export const IDLE_THRESHOLD_MAX_MINUTES = 60;
/** A whole number within the limits. */
export function isValidIdleThreshold(minutes: number): boolean;

/** The active general task with this name, ignoring case and surrounding spaces. */
export function findGeneralTask(
  tasks: readonly Task[],
  name: string,
): Task | undefined;

/** Adds a task, and its project if it has one, to an unassigned entry (decision 3). */
export function assignEntry(
  entry: TimeEntry,
  task: Pick<Task, 'id' | 'projectId'>,
  project?: Pick<Project, 'id' | 'hourlyRateCents' | 'currency'>,
): TimeEntry;

/** Runs an idle-stopped entry again. */
export function reopenEntry(entry: TimeEntry, now: IsoUtc): TimeEntry;

/** Latest end for Keep without overlapping another entry; null if nothing can be kept. */
export function keepableUntil(
  stopped: TimeEntry,
  others: readonly TimeEntry[],
  until: IsoUtc,
): IsoUtc | null;
```

`keepIdleTime(entry, now)` is unchanged; callers pass the result of `keepableUntil` as `now`.

### `@tt/data-access`: time and timer

```ts
export interface Clock {
  /** Last tick. Updates every second while an entry runs, and when the page becomes visible. */
  readonly now: Signal<IsoUtc>;
  /** The exact current time, for writes. */
  read(): IsoUtc;
}
export const CLOCK: InjectionToken<Clock>;

export interface Timer {
  readonly running: Signal<TimeEntry | null>;
  readonly elapsed: Signal<Seconds>;
  start(next?: NewEntryInput): Promise<void>;
  stop(): Promise<void>;
  switch(next: NewEntryInput): Promise<void>;
  /** Called by TimerRuntime only: the stored running entry changed. */
  sync(running: TimeEntry | null): void;
}
export const TIMER: InjectionToken<Timer>;

export interface TimerState {
  readonly running: TimeEntry | null;
  readonly runningProject?: Project;
  readonly settings: Settings;
}
export interface TimerGate {
  /**
   * In one transaction: reads the state, calls `decide` (synchronous), saves the entries it returns.
   * Resolves to the entry running afterwards. Rejects, saving nothing, if `decide` or storage fails.
   */
  change(
    decide: (state: TimerState) => readonly TimeEntry[],
  ): Promise<TimeEntry | null>;
}
export const TIMER_GATE: InjectionToken<TimerGate>;
```

Callers build `NewEntryInput` from the picked `Task` and copy both `id` and `projectId`. The domain can't notice a missing project.

### `@tt/data-access`: stores for the UI

```ts
export interface TodayRow {
  readonly entry: TimeEntry;
  /** Only the part that falls on today. */
  readonly seconds: Seconds;
  readonly project?: Project;
  readonly task?: Task; // without project = general task; neither = unassigned
}
export class EntriesStore {
  readonly today: Signal<readonly TodayRow[]>; // newest first, running entry included
  readonly todayTotal: Signal<Seconds>;
  readonly loaded: Signal<boolean>; // false until the first read
  assign(id: EntryId, taskId: TaskId): Promise<void>; // reads the task and its project itself
}

export interface TaskGroup {
  readonly project: Project | null; // null = general tasks
  readonly tasks: readonly Task[];
}
export class ProjectsStore {
  /** General tasks first, then projects by name; nothing archived, no empty groups. */
  readonly groups: Signal<readonly TaskGroup[]>;
  /** Returns the existing task if that name is taken. */
  createGeneralTask(name: string): Promise<Task>;
}

export type HintId = 'idle-prompt' | 'idle-unsupported';
export class HintsStore {
  readonly dismissed: Signal<ReadonlySet<HintId> | undefined>; // undefined while loading
  dismiss(id: HintId): Promise<void>;
}

export class SettingsStore {
  readonly settings: Signal<Settings | undefined>; // undefined while loading
  updateIdle(
    patch: Partial<Pick<Settings, 'idleThresholdMinutes' | 'idleAction'>>,
  ): Promise<void>; // RangeError outside 2–60 or for a non-integer
}

export interface AwayNotice {
  readonly entryId: EntryId;
  readonly action: IdleAction;
  readonly reason: IdleStopReason;
  readonly stoppedAt: IsoUtc;
  readonly returnedAt: IsoUtc | null;
}
export class AwayStore {
  readonly notice: Signal<AwayNotice | null>;
  /** Null hides Keep. */
  readonly keepableUntil: Signal<IsoUtc | null>;
  /** False once another entry was tracked since the stop: the banner then offers Resume and Keep. */
  readonly canKeepGoing: Signal<boolean>;
  resume(): Promise<void>; // new entry, same project, task, note and billable flag
  keep(): Promise<void>;
  keepGoing(): Promise<void>; // 'ask' only; does what keep() does if something else is running
  dismiss(): Promise<void>;
}

export class TimerRuntime {
  readonly ready: Signal<boolean>; // startup recovery finished
  readonly storageError: Signal<boolean>;
}
```

### `@tt/data-access`: activity

```ts
export type IdleCapability = 'unsupported' | 'prompt' | 'granted' | 'denied';
export type ActivityEvent =
  | { readonly type: 'away'; readonly signal: IdleSignal; readonly at: IsoUtc }
  | { readonly type: 'alive'; readonly at: IsoUtc }
  | { readonly type: 'returned'; readonly at: IsoUtc };

export interface ActivityMonitor {
  readonly capability: Signal<IdleCapability>;
  /** Call directly in a click handler, with no await before it. */
  requestPermission(): Promise<void>;
  /** Listens while subscribed. */
  watch(thresholdMinutes: number): Observable<ActivityEvent>;
}
export const ACTIVITY_MONITOR: InjectionToken<ActivityMonitor>;
```

`@tt/data-access` also exports `provideDataAccess()`, `PendingTimer` and the fakes: `FakeClock`, `FakeTimer`, `FakeTimerGate`, `FakeActivityMonitor`. The fakes are plain classes without Vitest imports, so production builds drop them. Stores reach Dexie through repository interfaces inside the library (PLAN section 2), so Phase 6 can replace them.

## Storage

Database `stint`, version 1:

| Table      | Indexes                     | Content                                                               |
| ---------- | --------------------------- | --------------------------------------------------------------------- |
| `projects` | `id`                        | `Project`                                                             |
| `tasks`    | `id, projectId`             | `Task`                                                                |
| `entries`  | `id, &running, start, end`  | `TimeEntry`, plus `running: 1` on the running row only                |
| `settings` | `key` (one row, `'app'`)    | `Settings`; created if missing, with the browser's time zone          |
| `state`    | `key` (`'away'`, `'hints'`) | the `AwayNotice`; which one-time tips and prompts have been dismissed |

- General tasks have no `projectId`, so they are missing from that index. Read all tasks and group them in memory. Never store `null` or `''` instead.
- `createGeneralTask` looks for the name and adds the task in one transaction, so two tabs can't create it twice.
- Running rows are not in the `end` index. Today = rows with `end` after the start of the day, plus the running row.
- Never edit a released version. A new index or shape gets `version(n + 1)`, with an `upgrade` function if rows change and a test that opens a database of the previous version.

## Data flow

**Command:** UI → `Timer` → `TimerGate.change` → domain function → rows saved → `running` signal set.
**Any other write:** Dexie `liveQuery` → `TimerRuntime` → `timer.sync(entry)`.

`TimerRuntime` starts with the app:

1. Reads the running entry and applies `resolveIdle` with `closed`. Then calls `sync` and sets `ready`. Start and stop are disabled until then.
2. Turns ticking on while an entry runs. Subscribes to `watch()` while an entry runs or a notice has no `returnedAt`; subscribes again when the threshold changes.
3. `away`: in one transaction, reads the running entry, applies `resolveIdle`, and saves the ended entry and the notice. For `sleep`, it uses the later of `signal.lastTickAt` and the stored `lastActiveAt`: if another tab kept ticking, the computer was awake.
4. `alive`: saves `lastActiveAt` if the entry still runs and the value is newer.
5. `returned`: sets `returnedAt` once. After a `sleep` or `closed` stop it is set immediately, so the time Keep offers can't grow while the banner waits. Opening the app also counts as a return.

`BrowserActivityMonitor` emits:

- `away: sleep` when more than 90 s passed since the last tick. It checks this before handling any tick, detector event, `visibilitychange`, focus, or `pointerdown`/`keydown` (capture phase). The domain decides whether the gap is long enough to stop.
- `away: idle` or `away: locked` from `IdleDetector`, only when `granted`, including when the detector is already idle or locked at the start.
- `alive` every 30 s, when the page is hidden or closed, and on activity in the app (at most every 10 s).
- `returned` when the detector reports active and unlocked, or on activity in the app.

It never asks for permission by itself, and stops the detector through an `AbortSignal`. If the clock moves backwards, it only resets its last tick.

## Screens

- **Timer bar** (`feature-timer`, in the shell on every page): status dot, picker, digits, Start/Stop button. Layout per the brief: second header row when wide, floating accessory when compact.
- **Picker:** Angular Aria `ngCombobox` on an `<input>`, with an `ngListbox` popup, `selectionMode="explicit"` (otherwise the arrow keys would switch tasks) and `focusMode="activedescendant"`. The app filters by task and project name. "No task" comes first, then general tasks, then projects. When the typed name is not blank and `findGeneralTask` finds nothing, the last option is **Create "name"**; Enter picks it only when it is the active option. A new task is then treated like a picked one. Enter on the selected option returns an empty value: treat it as "close, no change". While stopped, picking only selects; while running, see decision 4. "No task" while running does nothing. Picking the current task does nothing. On compact screens the popup opens upwards.
- **Today:** on compact screens, large digits under the title. Then the banner, the idle detection prompt, the day's total and the list. A row shows project dot, task and project ("General task" when it has no project, "No task" when unassigned), start–end, duration, a text label for idle stops ("Stopped: screen locked") and, if unassigned, an **Assign** action using the same picker.
- **Away banner** (`role="status"`, on Today, with a short "You were away" link in the timer bar on other pages): "Write proposal stopped at 14:32. Screen locked for 47 min."
  - `stop`: **Resume**, **Keep the 47 min**, Dismiss.
  - `ask`: **Keep going**, **Resume without it**, **Stop at 14:32** (dismisses).
  - If something is already running: only **Keep** and Dismiss. Keep is hidden below one minute.
- **Idle detection prompt:** a quiet row with an **Enable idle detection** button, when the capability is `prompt` and Today has an entry. When `unsupported`, a one-time tip to use Chrome or Edge. Both can be dismissed.
- **Settings:** threshold (2–60 minutes), action (stop or ask), and the state of idle detection, with a hint about browser settings when `denied`.
- **Storage failure:** the timer bar says time can't be saved in this browser, and Start is disabled.

## Exercises

| ID  | You write                                                                                                  | Time       | Agents write around it                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E2a | `TimerStore implements Timer` in `libs/data-access/src/lib/timer/timer-store.ts`                           | ~60–90 min | `CLOCK`, `TIMER_GATE` with its transactions, `TimerRuntime`, startup recovery, activity monitor, the other stores                                             |
| E2b | `TabTitle` in `apps/web/src/app/tab-title.ts` and `ElapsedDisplay` in `libs/ui/src/lib/elapsed-display.ts` | ~45–60 min | `PAGE_TITLE: InjectionToken<Signal<string>>` in `apps/web/src/app/page-title.ts`, set from the router's title; the display's token classes in `components.md` |

`TimerStore` uses only `CLOCK`, `TIMER_GATE`, `createId` and domain functions. It knows nothing about Dexie, idle detection or other tabs.

**E2a criteria** (tested with `FakeClock` and `FakeTimerGate`):

- [ ] A1. At first `running()` is `null` and `elapsed()` is `0`. Neither can be set from outside.
- [ ] A2. `start()` saves one unassigned entry that starts at the clock's exact time; `running()` is that entry.
- [ ] A3. `elapsed()` follows the clock's ticks in whole seconds and is never negative.
- [ ] A4. `start(next)` while an entry runs saves both the ended entry (`'switch'`) and the new one in a single `change` call.
- [ ] A5. `stop()` saves the entry with `'manual'` and its rate snapshot; `running()` is `null`. With nothing running it saves nothing.
- [ ] A6. `switch(next)` does what `start(next)` does, but saves nothing if nothing is running.
- [ ] A7. When the stored state differs from the signal (another tab), the stored state wins.
- [ ] A8. If the gate rejects, the command rejects and the signals don't change.
- [ ] A9. `sync(entry)` and `sync(null)` update `running` and `elapsed` without saving.

**E2b criteria** (tested with `FakeTimer`):

- [ ] B1. While running, the tab title is `0:42:07 · Today · Stint` and follows `elapsed`.
- [ ] B2. When stopped, the title is the page title. Changing page updates it in both states.
- [ ] B3. `<tt-elapsed-display [seconds] [running]>` shows the seconds in the format of the `duration` pipe and updates when the input changes. `seconds` is required; `running` defaults to `false`.
- [ ] B4. The host has `role="timer"`, tabular mono digits, and `data-running` only while running.

**While they are open.** Stubs compile but are not connected, so the app builds and runs:

| Place            | Until the exercise is done                                       | After                  |
| ---------------- | ---------------------------------------------------------------- | ---------------------- |
| `app.config.ts`  | `TIMER` → `PendingTimer` (nothing runs, commands reject)         | `TIMER` → `TimerStore` |
| `app.ts`         | `TabTitle` not injected; the title strategy sets the title alone | `TabTitle` injected    |
| Timer bar, Today | the existing `duration` pipe                                     | `ElapsedDisplay`       |

You make each change as the last step of the exercise. Playwright tests that need a real timer stay `test.fixme` until E2a is connected.

## Acceptance criteria

Threshold 10 minutes unless stated.

**Domain**

- [ ] D1. `startTimer` with `now` before the running entry's start: the old entry has zero length at its own start; the new one starts at `now`.
- [ ] D2. `assignEntry`: a running entry gets no snapshot. An ended one gets the project's own rate (`0` included); with a general task, or a project without a rate, it keeps its snapshot. Throws if the entry already has a task or project, or if `project` is not the task's project.
- [ ] D3. `reopenEntry`: works for the four idle reasons; throws for running, `manual` and `switch` entries.
- [ ] D4. `keepableUntil`: no other entry → `until`; next entry at 15:00 → 15:00; another entry covering `stopped.end` → `null`; `until` not after `stopped.end` → `null`; running entries are respected.
- [ ] D5. `createTask` without `projectId` leaves the key out; `''` and `'  '` still throw. `startTimer` with only a `taskId` starts an entry without a `projectId` key; it stops at the default rate.
- [ ] D6. `findGeneralTask`: `' admin '` finds `Admin`; ignores archived tasks and tasks in projects; a blank name finds nothing.
- [ ] D7. `isValidIdleThreshold`: true for 2 and 60; false for 1, 61, 2.5 and `NaN`.

**Storage and two tabs** (two Dexie instances on one `fake-indexeddb`)

- [ ] S1. After `start` resolves, a new database connection finds the running entry.
- [ ] S2. Saving a second running row fails and changes nothing.
- [ ] S3. Two connections start at the same time: one entry runs, the other is ended with `'switch'`.
- [ ] S4. Both report the same idle stop: one ended entry, one notice.
- [ ] S5. A late heartbeat never changes an ended entry or moves `lastActiveAt` back.
- [ ] S6. Two first launches at once create one settings row.
- [ ] S7. Two connections create the general task `Admin` at the same time: one task, and both calls return it.
- [ ] S8. `groups` lists general tasks first, then projects by name, without archived ones or empty groups.
- [ ] S9. Assigning a stopped entry to a task in a project with a rate saves the project and its rate. With a general task the saved rate stays.

**Activity and recovery**

- [ ] M1. Ticks 60 s apart for 30 minutes with a 2-minute threshold never stop the timer.
- [ ] M2. A 47-minute gap ends the entry at the last tick, `'sleep'`. A 9-minute gap changes nothing.
- [ ] M3. A `locked` event as the first event after a 47-minute gap gives the result of M2.
- [ ] M4. A gap in one tab while another kept saving `lastActiveAt` changes nothing.
- [ ] M5. Idle ends the entry 10 minutes before the event. Locked ends it at the event if the user was active.
- [ ] M6. On startup, `lastActiveAt` 47 minutes ago ends the entry there, `'closed'`; 5 minutes ago keeps it running.
- [ ] M7. Loading the page never calls `requestPermission`; the button calls it once. Without `IdleDetector` the capability is `unsupported` and nothing throws.
- [ ] M8. Changing the threshold restarts the detector with the new value.

**Away notice**

- [ ] N1. The ended entry and the notice are saved together, in both modes. A reload shows the banner again.
- [ ] N2. Resume starts a new entry with the same project, task, note and billable flag, and removes the notice.
- [ ] N3. Keep ends the entry at `returnedAt`, even when pressed two hours later.
- [ ] N4. With a new entry started after the stop, Keep ends where that entry starts, and the new entry still runs.
- [ ] N5. In `ask`, Keep going runs the same entry again. If another tab started one, it does what Keep does.
- [ ] N6. In `ask`, closing the page unanswered counts nothing after `stoppedAt`.

**UI**

- [ ] U1. Start, stop, switch and assign work by mouse and by keyboard alone. The bar is on every page.
- [ ] U2. `S` works on the page and on a focused button. It does nothing in an input, textarea, select, editable element or the open picker, with Ctrl/⌘/Alt, on key repeat, or during text composition.
- [ ] U3. `Space` on a focused button presses only that button; elsewhere it scrolls.
- [ ] U4. In the picker, typing filters, arrows move without switching, Enter picks, Escape closes and leaves the timer alone.
- [ ] U5. The day's total equals the sum of the rows. An entry from yesterday 23:30 to 00:20 shows `0:20:00`. The list changes day at local midnight while a timer runs.
- [ ] U6. Settings reject 1, 61 and 2.5 minutes with a message, and survive a reload.
- [ ] U7. At 390 × 844 the open picker is fully visible and touch targets are at least 44 px.
- [ ] U8. axe finds no violations on Today (empty, running, banner, open picker) and Settings, in light and dark.
- [ ] U9. Typing a new name offers Create; choosing it creates one general task and uses it (selects when stopped, assigns or switches when running). An existing general name in other case offers no Create; a task with that name in a project still does.
- [ ] U10. Picking a task from a project starts, switches or assigns with both its task and its project.

**End to end:** reload while running, switch, M2, M5, M6, N2–N6 and U1–U10.

## How tests fake time and events

| Level              | Time                                                                                      | Idle, lock, sleep                                                                                                                           |
| ------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Stores and UI      | `FakeClock`                                                                               | `FakeActivityMonitor.emit(event)`                                                                                                           |
| Monitor, `CLOCK`   | Vitest fake timers; a sleep gap = `vi.setSystemTime` forward, then one tick. No database. | a fake `IdleDetector` class on `window`                                                                                                     |
| Dexie repositories | times passed as arguments, real timers (`fake-indexeddb` needs them)                      | not used                                                                                                                                    |
| Playwright         | `page.clock.install` before `goto`; `runFor` = time passes; `fastForward` = sleep gap     | an init script replaces `window.IdleDetector` and its permission query. Playwright can't grant this permission. No test code in production. |

Phase 2 has no screen that creates projects, so tests seed them: unit tests in the fake or test database, Playwright by writing `projects` and `tasks` rows to IndexedDB. Seed at least one project with a rate, one without, and one archived.

For a closed browser, the test writes a running row with an old `lastActiveAt` to IndexedDB, then loads the page. Timer and sleep tests run in Chromium, Firefox and WebKit; idle and lock tests in Chromium only.

## Slices

| Order | Owner             | Slice                                                                                                | Needs                   |
| ----- | ----------------- | ---------------------------------------------------------------------------------------------------- | ----------------------- |
| 1     | architect         | Contracts above, as types and stubs; ADRs; PLAN wording (done)                                       | approval                |
| 1     | devops-engineer   | The three packages; Firefox and WebKit in the CI browser install                                     | approval                |
| 2     | domain-engineer   | D1–D7, test-first                                                                                    | contracts               |
| 2     | data-engineer (A) | `CLOCK`, the four fakes, `PendingTimer`, schema, gate (S1–S3, S6)                                    | contracts, packages     |
| 2     | designer          | `components.md`: timer bar, picker, buttons, elapsed display, entry row, banner, prompt, form fields | contracts               |
| 3     | angular-tutor     | E2a and E2b guides, stubs, exercise specs; the `PAGE_TITLE` token                                    | fakes                   |
| 3     | data-engineer (B) | Monitor, runtime, stores (S4, S5, S7–S9, M, N)                                                       | domain, slice A         |
| 4     | **user**          | E2a, E2b, then connect them; can run alongside every later slice                                     | tutor                   |
| 4     | ui-engineer       | Timer bar, picker, shortcuts, Today, banner, prompt, Settings, title strategy that sets `PAGE_TITLE` | designer, slice B       |
| 5     | qa-engineer       | Playwright browsers and helpers, end-to-end tests, axe                                               | UI; E2a for timer flows |
| 6     | fresh reviewer    | Phone and desktop screenshots against the brief, two rounds at most                                  | UI, E2a, E2b            |

## Known limits

- Safari and Firefox can't see a locked screen or an idle user while the computer stays awake.
- A browser that suspends the tab for longer than the threshold (common on phones) looks like sleep. The timer stops, and Keep restores the time.
- If a sleeping computer wakes briefly more often than the threshold, each gap may be too short to count as sleep. The 60-minute maximum limits this; to be checked on a real Mac.
- After a crash, up to 30 s of work is lost (about 60 s in a throttled tab).

## Done when

- `pnpm exec nx run-many -t lint test build` and `pnpm exec nx e2e web-e2e` pass, and the Vercel preview is green.
- E2a and E2b are reviewed and connected (or skipped), and no `test.fixme` is left.
- On a real Mac with Chrome: lock the screen, close the lid for longer than the threshold, and quit the browser. The entry ends at the right time in each case.

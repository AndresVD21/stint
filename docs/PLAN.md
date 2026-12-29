# Stint — Build Plan

**Stint** is an Angular time tracker, built to learn the modern Angular toolset (signals, zoneless, new control flow, signal forms, `resource`/`httpResource`, Vitest, `@defer`), deployed on Vercel, built by a small team of Claude Code agents in one Nx monorepo.

---

## 1. What we are building

| Capability                | Details                                                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Timer** (core)          | Start / stop / switch. Task is optional: you can start "unassigned" and assign later. Survives page reloads and closed tabs. Shows elapsed time in the page and the browser tab title.                                    |
| **Idle auto-stop** (core) | When you go idle, lock the screen, the computer sleeps or the browser is closed, the timer stops **at the moment you left**, so idle time is never billed. On return you see what happened and can resume with one click. |
| **Projects**              | Name, color, client, hourly rate, currency, archived flag. Every task in the project bills at the project rate.                                                                                                           |
| **Tasks**                 | Belong to a project and inherit its rate, or stand alone as a **general task** at the default rate (ADR 0009). Many projects active in parallel; you switch between their tasks during the day.                           |
| **Time entries**          | Start, end, task/project, note, billable flag. Manual add/edit/delete.                                                                                                                                                    |
| **Totals**                | Time per task and project; per day, week, month and any custom date range.                                                                                                                                                |
| **Billing**               | Amount = billable hours × effective rate, with optional rounding. Per project/client for a range. CSV export.                                                                                                             |
| **Settings**              | Default hourly rate, currency, start day of week, rounding rule.                                                                                                                                                          |

### Domain rules (confirmed — every agent builds the same thing)

- **One running timer at a time** ✅ confirmed. Starting a new one stops the current one. A running entry is one with `end = null`.
- **Rates live on the project** ✅ confirmed. Effective rate = `project.rate ?? settings.defaultRate`. All tasks of a project bill the same. Entries with no project (unassigned, or on a general task) use the default rate. (A per-task override can be added later as an ADR if ever needed.)
- **The rate is snapshotted onto the entry when it stops**, so changing a project rate later does not rewrite past invoices. (Editing an entry can re-apply the current rate on request.)
- **Integers only** ✅ confirmed: durations in seconds, money in cents (minor units). No floating-point money.
- **Store timestamps in UTC (ISO strings); bucket by the user's local day** ✅ confirmed. An entry that crosses midnight is split across the two days in reports.
- **Rounding** (setting): none / up to 6 / 15 / 30 minutes, applied per entry for billing only. Raw time is never changed.
- **Idle time is never counted by default.** When idleness is detected, the running entry ends at the _last moment of activity_, not at the moment we noticed. Keeping the idle time is always an explicit user choice. (Details: section 2, "Idle detection".)

### Data model (`libs/domain`)

```ts
Project   { id, name, color, client?, hourlyRateCents?, currency, archived, createdAt }
Task      { id, projectId?, name, archived, createdAt }   // no projectId = general task
TimeEntry { id, projectId?, taskId?, start, end | null, note?, billable, rateCentsSnapshot?,
            lastActiveAt?,                                   // heartbeat while running
            stopReason?: 'manual' | 'switch' | 'idle' | 'locked' | 'sleep' | 'closed' }
Settings  { defaultRateCents, currency, weekStartsOn: 0|1, rounding: 'none'|6|15|30, timezone,
            idleThresholdMinutes /* default 10 */, idleAction: 'stop' | 'ask' /* default 'stop' */ }
```

---

## 2. Architecture

### Monorepo (Nx)

```
stint/
├─ apps/
│  ├─ web/              Angular app → Vercel
│  ├─ web-e2e/          Playwright end-to-end tests
│  └─ api/              (Phase 6) Vercel functions, only if we add a backend
├─ libs/
│  ├─ domain/           Pure TypeScript: models, time math, billing, aggregation. No Angular.
│  ├─ data-access/      Repositories: IndexedDB now, HTTP later. Signal-based stores.
│  ├─ ui/               Design tokens (theme.css) + presentational components (button, duration, color dot, range picker, bar chart)
│  ├─ feature-timer/    Timer bar + today's entries
│  ├─ feature-projects/ Projects & tasks CRUD
│  ├─ feature-entries/  Entry log & manual editing
│  └─ feature-reports/  Totals, ranges, billing, CSV
├─ docs/
│  ├─ PLAN.md           (this file)
│  ├─ design/           Design brief, references, Codex mockups, token decisions
│  ├─ adr/              Architecture decision records
│  ├─ exercises/        Your hands-on exercises: guide, hints, status (see section 4b)
│  └─ learning/         One note per phase: the Angular concepts used and why
├─ .claude/agents/      Agent definitions (one per role)
├─ CLAUDE.md            Conventions every agent follows
└─ vercel.json
```

**Why Nx:** one repo for the app, libraries, e2e tests and a later API; `nx affected` keeps CI fast; and **module-boundary lint rules** enforce the architecture, which also enforces _which agent may touch what_.

| Tag                | May depend on           |
| ------------------ | ----------------------- |
| `type:domain`      | nothing                 |
| `type:data-access` | domain                  |
| `type:ui`          | domain                  |
| `type:feature`     | data-access, ui, domain |
| `type:app`         | anything                |

### Runtime choices

- **Zoneless**, standalone components, `OnPush` everywhere, new control flow (`@if`, `@for`, `@switch`, `@let`, `@defer`).
- **State: plain signal services** ✅ decided, no NgRx. One injectable store per area (`TimerStore`, `ProjectsStore`, `EntriesStore`, `SettingsStore`), each `providedIn: 'root'`:
  - private writable `signal`s; public read-only views via `.asReadonly()` and `computed`
  - methods are the only way to change state (`start()`, `stop()`, `rename()`...); components never `set` a store signal
  - async data enters through `toSignal` (Dexie `liveQuery`) or `resource()`; side effects outside Angular (tab title, storage) in `effect`
  - business rules are called from `libs/domain`, never written inside the store
- **Persistence:** ✅ decided — local-first with IndexedDB (Dexie), behind a `Repository` interface so Phase 6 can swap in HTTP without touching features.
- **Rendering:** client-side (CSR). The data is local, so SSR gains little now; it can be revisited in Phase 6.
- **Styling: no component library.** Tailwind CSS v4 driven by our own design tokens (`@theme` + CSS custom properties) for the look; **Angular Aria** (headless, accessible behavior: combobox, listbox, menu, tabs) and **Angular CDK** (overlay, dialog) for behavior. We own every pixel and write no Material boilerplate. Tailwind is chosen partly because Codex and similar tools output Tailwind markup, so their mockups port almost directly. The visual direction is in `docs/design/BRIEF.md`.
- **Tests:** Vitest (unit, the Angular CLI default since v21), Playwright (e2e).
- **Clock as a DI token** (`CLOCK`) so timer and report logic can be tested with a fake time.

### Idle detection

A web page cannot directly see "the screen turned off". We combine four signals; together they cover the real cases:

| Signal                                                        | Detects                                                                           | Browsers                | How the entry is ended                                                                                                                                 |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Idle Detection API** (`IdleDetector`, asks permission once) | No keyboard/mouse input anywhere on the computer for N minutes; **screen locked** | Chrome, Edge (Chromium) | Idle: `end = now − threshold` (when idle started), `'idle'`. Locked: `end = now` if the user was active, else `now − threshold`, `'locked'` (ADR 0005) |
| **Heartbeat gap** (the 1-second tick jumps forward)           | Computer **slept** (lid closed, screen off with sleep)                            | All                     | If the gap ≥ threshold: `end = last tick before the gap`; `stopReason: 'sleep'`                                                                        |
| **Persisted heartbeat** (`lastActiveAt` saved every 30 s)     | Browser/app **closed or crashed** while running                                   | All                     | On next launch, if `now − lastActiveAt ≥ threshold`: `end = lastActiveAt`; `stopReason: 'closed'`                                                      |
| **In-app activity** (pointer, keys, focus)                    | Activity inside the app only                                                      | All                     | Only refreshes `lastActiveAt`; never stops the timer on its own, because you are often working in other apps while the tab is in the background        |

- **Limitation, stated plainly:** in Safari/Firefox, a screen that turns off _without_ the computer sleeping can't be detected; the app shows a one-time tip there ("use Chrome/Edge, or the installed app, for full idle detection"). If full OS-level idle on every browser ever matters, a desktop wrapper (Tauri) is the fix; that would be a future ADR.
- **On return** a banner says e.g. _"Write proposal stopped at 14:32. Screen locked for 47 min."_ with **Resume** (new entry, same task) and **Keep the 47 min** (extends the entry to the moment you came back, or to the start of the next entry if that is earlier). With `idleAction: 'ask'` the entry is also ended at once, and the banner adds **Keep going**, which runs the same entry again (ADR 0008).
- **Where the code lives:** pure rules (`resolveIdle(entry, signal, now, settings)` → ended entry) in `libs/domain`; the `ActivityMonitor` service (IdleDetector, heartbeat, visibility, persistence) in `libs/data-access`, behind an interface so unit tests can inject a fake (e2e tests replace the browser's `IdleDetector` instead); the banner in `feature-timer`.

---

## 3. Agents

Each agent is a Claude Code subagent in `.claude/agents/`. The main session acts as **orchestrator**: it picks the phase, hands slices to agents, and merges. Agents that run in parallel work in separate git worktrees/branches.

| Agent             | Owns                                                                                                       | Does not touch                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `architect`       | `docs/`, ADRs, `libs/domain` public types (contracts), Nx tags/boundaries                                  | feature implementation                             |
| `domain-engineer` | `libs/domain` (time math, billing, aggregation) — strict TDD                                               | Angular code                                       |
| `data-engineer`   | `libs/data-access`, `apps/api` (Phase 6)                                                                   | UI                                                 |
| `designer`        | `docs/design/`, design tokens (`libs/ui/src/styles/`), turning Codex mockups into tokens + component specs | Angular logic, stores                              |
| `ui-engineer`     | `apps/web`, `libs/ui` components, `libs/feature-*`                                                         | domain rules, persistence internals, tokens        |
| `qa-engineer`     | `apps/web-e2e`, test review, accessibility checks                                                          | production code (reports bugs instead)             |
| `devops-engineer` | CI workflows, `vercel.json`, Nx config, env vars                                                           | app code                                           |
| `angular-tutor`   | `docs/exercises/`, `docs/learning/`, exercise stubs + `*.exercise.spec.ts` files                           | the solution of an open exercise (never writes it) |

**Per-phase flow:**

1. `architect` writes the phase spec + contract changes (types, interfaces) → short ADR if a decision was made.
   - Right after, `angular-tutor` prepares **your exercises** for the phase: guide, stub files that compile, and an exercise spec that fails until you solve it.
   - **You** solve them while steps 2–3 run. Agents that depend on your piece code against its interface (with a fake) and never fill it in.
2. `domain-engineer` and `data-engineer` work in parallel against the contracts. Meanwhile you generate mockups for the phase's screens in Codex (prompted from `docs/design/BRIEF.md`) and drop them in `docs/design/mockups/phase-N/`; `designer` reviews them against the brief and updates tokens/component specs.
3. `ui-engineer` builds the screens on top, from the mockups and tokens.
4. `qa-engineer` adds e2e coverage and reviews; bugs go back to the owner.
5. `devops-engineer` confirms the Vercel preview deploy is green.
6. `angular-tutor` reviews your solution, then writes `docs/learning/phase-N.md` from the actual code, your code included.

**Definition of done (every phase):** your exercises solved and reviewed (or explicitly skipped), unit + e2e tests green, `nx lint` clean (boundaries included), Vercel preview deployed, learning note written, phase checklist below ticked.

---

## 4. Phases

### Phase 0 — Foundations & first deploy

**Goal:** an empty app live on Vercel with CI, before any feature.

- Create Nx workspace with the Angular preset (latest Angular), zoneless, Vitest, ESLint, Prettier, strict TS.
- Create empty libs with tags + boundary rules.
- Add the Angular CLI MCP server (`ng mcp`) to `.mcp.json` so agents can query current Angular docs and best practices.
- GitHub repo, GitHub Actions: `nx affected -t lint test build`.
- Vercel project: build `npx nx build web`, output `dist/apps/web/browser`, SPA rewrite to `index.html`. Preview deploy per PR.
- Tailwind v4 + Angular Aria + CDK installed; `libs/ui/src/styles/theme.css` with the first tokens from the design brief (colors, type, spacing, radius, motion; light + dark).
- In parallel (you + Codex): app shell and timer screen mockups → `designer` turns them into tokens.
- App shell: routes for `/`, `/projects`, `/entries`, `/reports`, `/settings` (lazy `loadComponent`), nav, dark mode.

**Angular concepts:** standalone bootstrap, `provideZonelessChangeDetection`, `provideRouter` with lazy routes, `withComponentInputBinding`, Vitest setup, component styles vs global tokens.
**🛠 You build:** E0 · `DurationPipe` (seconds → `1:42:07`) and the lazy `/settings` route.
**Lead agents:** devops-engineer, architect, designer.

### Phase 1 — Domain core (no UI)

**Goal:** all the math, fully tested, before any screen depends on it.

- Models + ID generation.
- `durationOf(entry, now)`, `splitByLocalDay(entry, tz)`, `bucket(entries, 'day'|'week'|'month', range)`.
- `effectiveRate(project, settings)`, `roundDuration(seconds, rule)`, `billableAmount(...)`.
- Range helpers: today, this/last week (respecting `weekStartsOn`), this/last month, custom.
- Invariant: `startTimer` when one is running → returns stop + start.
- `resolveIdle(entry, signal, now, settings)` for each signal type (idle, locked, sleep gap, closed) → ended entry with the right `end` and `stopReason`; `keepIdleTime(entry, now)`.

**Concepts:** plain TypeScript, TDD with Vitest, fake clocks. (A good "Angular-free" phase.)
**🛠 You build:** E1 · `roundDuration` + `billableAmount`, test-first, and add your own edge-case tests.
**Lead agents:** domain-engineer (architect reviews contracts).

### Phase 2 — The Timer + idle auto-stop (MVP)

**Goal:** start/stop/switch, optional task, survives reload, and never counts idle time. This is the first useful version.

- `CLOCK` token + `now` signal ticking every second (only while a timer runs).
- `TimerStore`: `running = signal<TimeEntry | null>`, `elapsed = computed(...)`, `start(next?: NewEntryInput)`, `stop()`, `switch(next)`.
- IndexedDB repository (Dexie); running entry persisted immediately on start.
- Timer bar component: task picker (searchable; "no task" allowed; creates general tasks by name), big elapsed display, start/stop button, keyboard shortcuts (`S` start/stop, `⌘K` picker; not `Space`, which presses the focused button).
- Today's entries list under the timer, with daily total.
- Tab title shows elapsed while running (`effect` + `Title`).
- Assign a task to an unassigned entry afterwards.
- **Idle auto-stop** (see section 2): `ActivityMonitor` with IdleDetector (permission asked from a clear "Enable idle detection" prompt, not on page load), heartbeat-gap detection, `lastActiveAt` persisted every 30 s, closed-browser recovery on startup.
- "You were away" banner with **Resume** / **Keep the time**; idle-stopped entries marked in the list.
- Settings: idle threshold (default 10 min) and action (stop / ask).

**Concepts:** `signal`, `computed`, `effect`, `linkedSignal` (task picker selection that follows the running entry), `input()`/`output()`/`model()`, `DestroyRef`, `inject()`, `toSignal` (Dexie `liveQuery` and `IdleDetector` events → signals), injection tokens for swappable browser APIs, `@for` with `track`, `@let`, Angular Aria combobox for the task picker.
**🛠 You build:** E2a · the core of `TimerStore` (signals, `computed` elapsed, start/stop/switch). E2b · the tab-title `effect` and the elapsed display component with `input()`.
**Lead agents:** domain-engineer (idle rules), data-engineer → ui-engineer, qa-engineer (Playwright clock to fake sleep gaps; a fake `IdleDetector` in the page for idle/locked).

### Phase 3 — Projects & Tasks

**Goal:** organise work across several projects at once.

- Projects list + detail (`/projects/:id` bound straight to an input), create/edit/archive, color, client, hourly rate, currency.
- Tasks inside a project (they bill at the project rate), archive.
- Move a general task into a project. **Open question for the Phase 3 spec:** what happens to its past entries (keep them general at their saved rate, or move them too, and at which rate)?
- Changing a project rate asks whether to apply it to _unbilled past entries_ too (default: only new entries).
- Task picker in the timer groups tasks by project (grouping and general tasks exist since Phase 2); recent tasks first.
- Project totals (today / this week) on the list.

**Concepts:** **Signal Forms** (experimental — compare with typed Reactive Forms in the learning note), route input binding, `resource()` for async loads, functional route guards (unsaved changes), `@defer` for heavy dialogs.
**🛠 You build:** E3 · the project form with Signal Forms (validation included) and `/projects/:id` bound to an `input()`.
**Lead agents:** ui-engineer, data-engineer.

### Phase 4 — Entry log & editing

**Goal:** correct mistakes and add time you forgot to track.

- `/entries`: grouped by day, daily totals, filter by project/task/billable.
- Inline edit start/end/note/task; manual entry; delete with undo (snackbar).
- Validation: end after start, no overlap warning (overlap allowed but flagged).
- Large lists: CDK virtual scroll or `@defer (on viewport)` per day group.

**Concepts:** cross-field validation in Signal Forms, optimistic updates, `@defer` triggers, CDK.
**🛠 You build:** E4 · the inline-edit row: a `linkedSignal` draft that resets when the entry changes, plus the end-after-start validation.
**Lead agents:** ui-engineer, domain-engineer (overlap/validation rules).

### Phase 5 — Reports & Billing

**Goal:** answer "how much did I work and how much do I bill?"

- `/reports`: presets (today, this week, last week, this month, last month) + custom range picker; state in query params so reports are shareable/bookmarkable.
- Totals for the range; breakdown project → task; billable vs non-billable.
- Bar chart per day (hand-built SVG component — teaches template SVG binding; no chart library needed).
- Billing panel: per project/client, hours × rate, rounding applied, grand total, currency formatting.
- CSV export (entries and summary).

**Concepts:** `computed` pipelines over large data, query-param ↔ signal sync, `@defer` for the chart, `Intl` formatting via pipes, performance profiling in Angular DevTools.
**🛠 You build:** E5 · the SVG bar chart component (`computed` scales, `@for` bars) and the report range ↔ query-param sync.
**Lead agents:** domain-engineer (aggregations), ui-engineer, qa-engineer.

### Phase 6 — Accounts & sync (optional, decide after Phase 5)

**Goal:** use it on several devices.

- Option A: Vercel functions in `apps/api` + Postgres (Neon) + Drizzle + Auth.js.
- Option B: Supabase (Postgres + auth) called from the app.
- Swap `IndexedDbRepository` for an `HttpRepository` (or sync IndexedDB ↔ server).
- One-time import of local data after sign-in.

**Concepts:** `httpResource`, functional HTTP interceptors, auth guards, environment config, optionally SSR + hydration for a public landing page.
**🛠 You build:** E6 · loading projects with `httpResource` and a functional auth interceptor.
**Lead agents:** architect (ADR first), data-engineer, devops-engineer.

### Phase 7 — Polish

- PWA (installable, offline), cross-tab timer sync with `BroadcastChannel` (so two open tabs never both run or both idle-stop), "forgot to start the timer?" reminders, full keyboard support, accessibility audit, i18n of dates/currency, motion polish on the timer.
  **🛠 You build:** E7 · the `BroadcastChannel` service that keeps the timer in sync across tabs.
  **Lead agents:** ui-engineer, qa-engineer.

## 4b. Hands-on exercises

You write the pieces that carry each phase's key concept. They are chosen to be small (roughly 30–120 min), central (the app depends on them, so you see your code working) and concept-dense. The agents do the plumbing around them.

| ID  | Phase | You write                                                    | Concept you learn                                                      |
| --- | ----- | ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| E0  | 0     | `DurationPipe` + lazy `/settings` route                      | standalone pipes, `loadComponent`, a first Vitest spec                 |
| E1  | 1     | `roundDuration`, `billableAmount` + your own edge-case tests | TDD, integer money, pure functions                                     |
| E2a | 2     | `TimerStore` core                                            | `signal`, `computed`, `.asReadonly()`, `inject()`, DI tokens (`CLOCK`) |
| E2b | 2     | Tab-title `effect` + `ElapsedDisplay` component              | `effect` (and when not to use it), `input()`, OnPush in zoneless       |
| E3  | 3     | Project form + route-bound detail                            | Signal Forms, validation, `withComponentInputBinding`                  |
| E4  | 4     | Inline-edit row                                              | `linkedSignal`, cross-field validation                                 |
| E5  | 5     | SVG bar chart + range ↔ query params                         | `computed` derivations, SVG in templates, router + signals             |
| E6  | 6     | `httpResource` + auth interceptor                            | `httpResource`, functional interceptors                                |
| E7  | 7     | Cross-tab sync service                                       | `BroadcastChannel`, `DestroyRef`, effects across tabs                  |

**How each exercise works** (details in `docs/exercises/README.md`):

- The tutor creates `docs/exercises/E<id>-<slug>.md` (goal, concept primer, files, acceptance criteria, 3 levels of hints), stub files marked `// HANDS-ON E<id>`, and a `*.exercise.spec.ts` that fails until you solve it.
- Exercise specs are kept out of the normal `test` target, so other agents' CI stays green. You run them with `npx nx run <project>:exercise`.
- You choose a mode per exercise: **Guided** (stub + spec + hints), **Open** (only the contract and acceptance criteria; you write the tests too) or **Skip** (an agent implements it and the tutor writes a walkthrough instead).
- When it passes, ask the tutor to review: it explains what's good, what's idiomatic, and what to improve, without rewriting your code. Then the spec becomes a normal `.spec.ts` and joins CI.
- Status is tracked in `docs/exercises/README.md`.

---

## 5. Decisions

| #   | Decision                                                                                                        | Status     |
| --- | --------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | One running timer at a time                                                                                     | ✅ Decided |
| 2   | Rate set per project; all its tasks bill the same; default rate as fallback                                     | ✅ Decided |
| 3   | Seconds / cents / UTC timestamps, local-day bucketing                                                           | ✅ Decided |
| 4   | Idle, locked, sleep and closed browser stop the timer at the last activity                                      | ✅ Decided |
| 5   | No Angular Material: Tailwind v4 + own tokens + Angular Aria/CDK; designs from Codex via `docs/design/BRIEF.md` | ✅ Decided |
| 6   | Persistence: local-first with IndexedDB now; backend + accounts in Phase 6                                      | ✅ Decided |
| 7   | State: plain signal services, one store per area, no NgRx                                                       | ✅ Decided |
| 8   | Hands-on: you write one or two core pieces per phase (section 4b); agents never write them for you              | ✅ Decided |

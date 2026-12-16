# Phase 1 — Domain core (no UI)

**Goal:** all time, billing and idle math in `libs/domain`, fully tested, before any screen depends on it.
**Branch:** `phase-1/domain-engineer/domain-core` · **Decisions:** [ADR 0002](../adr/0002-time-representation.md) time, [0002](../adr/0003-entity-ids.md) IDs, [0003](../adr/0004-billing-arithmetic.md) billing, [0004](../adr/0005-idle-end-rules.md) idle ends, [0005](../adr/0006-currency-snapshot.md) currency snapshot (proposed, not in scope).

## Scope

In: models, factories, IDs, instants and local dates, `durationOf`, `splitByLocalDay`, `bucket`, ranges, `effectiveRate`, `roundDuration` + `billableAmount` (E1), `stopEntry` / `startTimer`, `resolveIdle` / `keepIdleTime`.
Out: per-project/task aggregation and CSV (Phase 5), overlap validation (Phase 4), `CLOCK` token and stores (Phase 2), manual entry factory (Phase 4).

## Contract changes

All contracts exist as stubs (`notImplemented(...)`) exported from `@tt/domain` (`libs/domain/src/index.ts`). Do not change exported signatures without asking the architect.

| Area    | File (`libs/domain/src/lib/`)                            | Exports                                                                                              |
| ------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| models  | `models/primitives.ts`                                   | `IsoUtc`, `LocalDate`, `TimeZone`, `Seconds`, `Cents`, `CurrencyCode`                                |
| models  | `models/ids.ts`                                          | `ProjectId`, `TaskId`, `EntryId`, `createId()`                                                       |
| models  | `models/project.ts`, `task.ts`                           | `Project`, `NewProjectInput`, `CreateContext`, `createProject`, `Task`, `NewTaskInput`, `createTask` |
| models  | `models/time-entry.ts`                                   | `TimeEntry`, `StopReason`, `IdleStopReason`, `NewEntryInput`                                         |
| models  | `models/settings.ts`                                     | `Settings`, `RoundingRule`, `WeekStartsOn`, `IdleAction`, `defaultSettings`                          |
| time    | `time/instant.ts`                                        | `toEpochSeconds`, `fromEpochSeconds`                                                                 |
| time    | `time/local-date.ts`                                     | `localDateOf`, `startOfLocalDay`, `addDays`, `dayOfWeek`, `isLocalDate`                              |
| time    | `time/duration.ts`, `split-by-local-day.ts`, `bucket.ts` | `durationOf`, `splitByLocalDay`, `DaySlice`, `bucket`, `Bucket`, `Granularity`                       |
| ranges  | `ranges/date-range.ts`                                   | `DateRange`, `RangePreset`, `presetRange`, `customRange`, `rangeBounds`                              |
| billing | `billing/effective-rate.ts`                              | `effectiveRate`, `EffectiveRate`                                                                     |
| billing | `billing/round-duration.ts` **(E1)**                     | `roundDuration`                                                                                      |
| billing | `billing/billable-amount.ts` **(E1)**                    | `billableAmount`, `BillableAmountInput`                                                              |
| timer   | `timer/timer.ts`                                         | `stopEntry`, `startTimer`, `RateSource`, `StartTimerContext`, `StartTimerResult`                     |
| idle    | `idle/idle.ts`                                           | `resolveIdle`, `keepIdleTime`, `IdleSignal`, `IdleResolution`                                        |

The doc comment on each function is its full behaviour. The criteria below are the minimum tests.

## Conventions (ADR 0002, 0002)

- `now: IsoUtc` is always an argument. Order: plan arguments, then `now`, then a `settings` `Pick`.
- Time math on whole seconds (`toEpochSeconds` floors). Written timestamps end in `.000Z`.
- Time zones via `Intl` only, no date library. Tests use real zones: `Europe/Madrid`, `America/New_York`, `America/Santiago`, `UTC`.
- All functions return new objects; inputs are never mutated.
- Errors: `RangeError` for bad values (negative, non-integer, bad date/zone, `from > to`); `Error` for broken invariants (stopping an ended entry).

## Acceptance criteria

### Models and IDs

- [ ] `createId()` returns distinct values matching `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`.
- [ ] `createProject` sets `id`, `createdAt = now`, `archived: false`; trims name and client (`'  '` client becomes `undefined`); keeps `hourlyRateCents: 0`; rejects empty name, rate `-1` or `1.5`, currency `'eur'`.
- [ ] `createTask` sets `id`, `createdAt`, `archived: false`; rejects empty name or `projectId`.
- [ ] `defaultSettings('Europe/Madrid')` equals `{ defaultRateCents: 0, currency: 'USD', weekStartsOn: 1, rounding: 'none', timezone: 'Europe/Madrid', idleThresholdMinutes: 10, idleAction: 'stop' }`; `defaultSettings('Mars/Base')` throws `RangeError`.

### Instants and local dates

- [ ] `toEpochSeconds('2026-01-01T00:00:00.999Z') === toEpochSeconds('2026-01-01T00:00:00Z')`; offsets accepted (`'2026-01-01T01:00:00+01:00'` equals the `Z` form); garbage throws `RangeError`.
- [ ] `localDateOf('2026-12-16T23:30:00Z', 'Europe/Madrid') === '2026-12-17'`; in `America/New_York` it is `'2026-12-16'`.
- [ ] `startOfLocalDay('2026-03-29', 'Europe/Madrid') === '2026-03-28T23:00:00.000Z'`; `'2026-10-25'` gives `'2026-10-24T22:00:00.000Z'`; `('2026-09-06', 'America/Santiago')` gives `'2026-09-06T04:00:00.000Z'` (midnight does not exist).
- [ ] `addDays('2028-02-28', 1) === '2028-02-29'`, `addDays('2026-01-01', -1) === '2025-12-31'`; `dayOfWeek('2026-12-16') === 3`; `isLocalDate('2026-02-30') === false`.

### `durationOf(entry, now)`

- [ ] Ended entry 09:00:00 to 10:30:00 gives `5400` regardless of `now`.
- [ ] Running entry uses `now`; `now` before `start` gives `0`; end before start gives `0`; zero-length gives `0`.
- [ ] Milliseconds are floored per endpoint (`.900` to `.100` one second later gives `1`).

### `splitByLocalDay(entry, timeZone, now)`

- [ ] Entry within one day gives one slice equal to the entry.
- [ ] Madrid entry 22:00 local to 02:00 local next day gives two slices, `7200` + `7200`, the boundary at local midnight.
- [ ] Entry spanning three days gives three slices; the middle one is the full local day.
- [ ] Ending exactly at local midnight gives one slice (no empty next-day slice).
- [ ] Zero-length entry gives one slice with `seconds: 0`.
- [ ] Across the DST change, a full local day is `82800` s (2026-03-29 Madrid) and `90000` s (2026-10-25 Madrid).
- [ ] Running entry splits up to `now`. For every case, the sum of slices equals `durationOf`.

### `bucket(entries, granularity, range, now, settings)`

- [ ] `'day'` over a 7-day range returns 7 buckets in order, empty days with `0`.
- [ ] `'week'` with `weekStartsOn: 1` vs `0` puts a Sunday entry in different buckets; the first and last buckets are clipped to the range.
- [ ] `'month'` across a year boundary returns December then January.
- [ ] An entry crossing midnight adds to both days; an entry partly outside the range counts only the inside part.
- [ ] `billableSeconds` counts only `billable: true` entries; running entries count to `now`.
- [ ] `range.from > range.to` throws `RangeError`.

### Ranges

- [ ] For `now = '2026-12-16T10:00:00Z'`, Madrid: `today` is `2026-12-16`; `thisWeek` is `2026-12-14..2026-12-20` (Monday start) and `2026-12-13..2026-12-19` (Sunday start); `lastWeek` (Monday) is `2026-12-07..2026-12-13`; `thisMonth` is `2026-12-01..2026-12-31`.
- [ ] `lastMonth` at `2026-01-10` is `2025-12-01..2025-12-31`; `thisMonth` in Feb 2028 ends on `2028-02-29`.
- [ ] Presets use the local day: `now = '2026-12-16T23:30:00Z'` in Madrid gives `today = 2026-12-17`.
- [ ] `customRange` accepts `from === to`; throws on `from > to` and invalid dates.
- [ ] `rangeBounds({ from: '2026-03-29', to: '2026-03-29' }, 'Europe/Madrid')` is `['2026-03-28T23:00:00.000Z', '2026-03-29T22:00:00.000Z')`.

### `effectiveRate(project, settings)`

- [ ] Project rate wins with the project currency (`source: 'project'`), including rate `0`.
- [ ] Project without rate, `null` or `undefined` falls back to `settings.defaultRateCents` and `settings.currency` (`source: 'default'`).

### `roundDuration` + `billableAmount` (E1, the user's exercise)

Behaviour is in the doc comments and ADR 0004. The angular-tutor writes `billing/*.exercise.spec.ts` and the exercise guide. No agent tests or implements these two functions while E1 is open. Minimum cases the exercise spec should cover:

- [ ] `roundDuration`: `'none'` unchanged; `(0, 15) → 0`; `(1, 6) → 360`; `(360, 6) → 360`; `(361, 6) → 720`; `(901, 15) → 1800`; `(5400, 30) → 5400`; negative or non-integer throws `RangeError`.
- [ ] `billableAmount`: `(3600 s, 10000, 'none') → 10000`; `(60 s, 10000, 15) → 2500`; `(1 s, 1800, 'none') → 1` (half up); `(1 s, 1799, 'none') → 0`; `(1200 s, 3333, 'none') → 1111`; rate `0` gives `0`; negative/non-integer input or an unsafe product throws `RangeError`.

### `stopEntry` / `startTimer`

- [ ] `stopEntry` sets `end`, `stopReason`, `rateCentsSnapshot` from `effectiveRate`; clamps `end` to `start`; throws on an ended entry or a `project.id` that differs from `entry.projectId`.
- [ ] `startTimer(null, next, now, ctx)` returns `{ stopped: null, started }` with `start = lastActiveAt = now`, `end: null`, `billable: true` by default, `id: ctx.id`.
- [ ] With a running entry: `stopped.end === now`, `stopReason: 'switch'`, rate snapshotted from `runningProject` (or default); `started.start === stopped.end`.
- [ ] Same task already running still gives stop + start. `taskId` without `projectId` throws.

### `resolveIdle` / `keepIdleTime`

Threshold 10 min, running entry started 09:00, `now` 12:00, unless stated.

- [ ] `idle` gives end 11:50, `stopReason: 'idle'`, `awaySeconds: 600`.
- [ ] `locked` with `userIdle: false` gives end 12:00, `awaySeconds: 0`; with `userIdle: true`, end 11:50. Both `'locked'`.
- [ ] `sleep` with `lastTickAt` 11:00 gives end 11:00, `'sleep'`; with `lastTickAt` 11:55 gives `null`.
- [ ] `closed` with `lastActiveAt` 10:00 gives end 10:00, `'closed'`; with 11:51 gives `null`; with no `lastActiveAt`, uses `start`.
- [ ] Idle that began before the entry started (entry started 11:55, `idle`) gives `end = start`, zero length.
- [ ] A sleep gap across local midnight ends the entry at `lastTickAt` (the day split stays correct).
- [ ] The ended entry has the rate snapshot; `action` mirrors `settings.idleAction`; a non-running entry gives `null`.
- [ ] `keepIdleTime(stoppedByIdle, now)` gives `end = now`, `stopReason: 'manual'`, keeps the snapshot; throws on a running entry, a `'manual'`/`'switch'` entry, or `now < end`.

## Slices

| Owner              | Slice                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| architect          | This spec, ADRs 0002–0006, the contracts (done). Reviews the domain PR for contract drift.                                                                          |
| angular-tutor      | `docs/exercises/E1-*.md`, the E1 stubs (`billing/round-duration.ts`, `billing/billable-amount.ts` already carry `// HANDS-ON E1`) and `billing/*.exercise.spec.ts`. |
| **user (E1)**      | Implements `roundDuration` and `billableAmount`, test-first, plus their own edge cases.                                                                             |
| domain-engineer    | Everything else above, test-first (`*.spec.ts` next to each file). Deletes `internal/not-implemented.ts` once unused (E1 files still use it until E1 is done).      |
| qa-engineer        | Reviews the domain specs against this list (DST, midnight, week start, zero length, running, idle before start, sleep across midnight).                             |
| data / ui / devops | Nothing to build. data-engineer may read `IdleSignal` and ADR 0005 to plan Phase 2's ActivityMonitor.                                                               |

## Done when

- `pnpm exec nx run-many -t lint test -p domain` green; every criterion above (except E1) has a test.
- E1 solved and reviewed, or skipped (then the domain-engineer implements it and the tutor writes a walkthrough).
- No `notImplemented` left outside the E1 files; no imports of Angular, RxJS, Dexie or browser-only APIs (`crypto.randomUUID` is the one allowed global).

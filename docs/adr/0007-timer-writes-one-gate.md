# ADR 0007 — One gate for timer writes

**Status:** Accepted · **Date:** 2026-12-22 · **Phase:** 2

## Context

PLAN section 1 allows one running entry. Two open tabs each hold their own signals, so a tab can act on stale state. Cross-tab sync is Phase 7, but the data must be right from Phase 2. IndexedDB also has a trap: `null` is not a valid key, so `end: null` rows are missing from an `end` index and can't be queried through it.

## Decision

- **The database decides, not the signal.** Start, stop, switch, idle stop, heartbeat, assign and keep each read the current rows, call the domain and write the result in one Dexie `rw` transaction. IndexedDB runs overlapping `rw` transactions one after another, across tabs too.
- **The schema enforces the rule.** The stored row of a running entry has `running: 1`; ended rows don't have the field. A unique index `&running` rejects a second running row (`ConstraintError`). The field stays inside `libs/data-access` and is not part of `TimeEntry`.
- **Signals follow.** `TimerStore` sets its signal from the result of the transaction. A `liveQuery` on the running entry corrects it when something else wrote (idle stop, another tab).

## Consequences

- A stale tab can't create a second running entry or end an entry twice.
- The screen updates after the write (a few milliseconds), not before it.
- Dexie sends `liveQuery` changes to other tabs, so most of Phase 7's cross-tab sync already happens. E7 needs a new look before Phase 7.
- Alternative rejected: in-memory state with a lock (`navigator.locks`). It protects the write but not the stale read before it.

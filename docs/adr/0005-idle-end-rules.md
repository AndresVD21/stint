# ADR 0005 — Where an idle stop ends the entry

**Status:** Accepted · **Date:** 2026-12-16 · **Phase:** 1 · **Refines:** PLAN section 2, "Idle detection" table

> **Amended by [ADR 0008](0008-away-notice.md) (2026-12-22):** with `idleAction: 'ask'` the ended entry is also saved at once, and the user is asked afterwards. Keep passes the moment the user came back (or the start of the next entry) as `now`, not the moment of the click. The end rules below are unchanged.

## Context

Binding rule (PLAN section 1, decision 4): idle, locked, sleep and closed stop the timer **at the last moment of activity**. The section 2 table used `end = now - threshold` for a locked screen too. When the user locks the screen by hand, that cuts up to `threshold` minutes of real work (10 min by default, every lunch break), which breaks the binding rule. The table also gave no minimum for the sleep gap.

## Decision

`resolveIdle(entry, signal, now, settings, project?)` with `threshold = idleThresholdMinutes * 60`:

| Signal                       | End of entry                            | Stops when                      |
| ---------------------------- | --------------------------------------- | ------------------------------- |
| `idle`                       | `now - threshold`                       | always                          |
| `locked` (user active)       | `now` (the lock is the moment you left) | always                          |
| `locked` (user already idle) | `now - threshold`                       | always                          |
| `sleep` (`lastTickAt`)       | `lastTickAt`                            | `now - lastTickAt >= threshold` |
| `closed`                     | `entry.lastActiveAt ?? entry.start`     | `now - end >= threshold`        |

- The end is clamped to `[entry.start, now]`.
- Below threshold, nothing stops and the gap counts, the same as a short idle. This also absorbs browser timer throttling of background tabs (up to 1 min), which can look like a short "sleep".
- The ended entry gets its rate snapshot (`stopEntry`). With `idleAction: 'ask'` the result is returned but the caller persists it only after the user confirms.
- `keepIdleTime(entry, now)` sets `end = now` and `stopReason: 'manual'`; it does not restart the timer.

## Consequences

- Manual screen locks no longer lose work time. ActivityMonitor (Phase 2) must pass the detector's `userState` with the `locked` signal.
- The `>=` comparison replaces the plan's `>` for `closed`, so that `idle` (away = exactly the threshold) and the others follow one rule.
- A kept entry is no longer marked as idle-stopped in the list.

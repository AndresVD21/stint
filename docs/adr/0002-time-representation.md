# ADR 0002 — Time representation in the domain

**Status:** Accepted · **Date:** 2026-12-16 · **Phase:** 1

## Context

PLAN section 1 fixes UTC ISO timestamps, integer seconds and local-day bucketing, but leaves open how "now" enters the domain, the precision, how time zones are handled without libraries, and how ranges are expressed.

## Decision

- **Time is an argument.** Every domain function that needs the current time takes `now: IsoUtc` (the same ISO string type as stored timestamps). The domain never reads a clock. Phase 2's `CLOCK` token produces the value; tests pass literals.
- **Whole seconds.** All math uses `toEpochSeconds(iso) = floor(Date.parse(iso) / 1000)`. Timestamps the domain writes are truncated to whole seconds (`.000Z`). So a duration is a difference of whole seconds, and the day slices of an entry always add up to its duration.
- **Time zones via `Intl` only** (no date library). The zone is an IANA name from `settings.timezone`. "Start of a local day" is the earliest whole second whose local date is that day (handles zones where DST skips midnight).
- **Local days are `YYYY-MM-DD` strings** (`LocalDate`). Calendar arithmetic on them uses UTC date math, independent of zone.
- **Ranges are inclusive local-day spans** `{ from, to }`; `rangeBounds` converts one to a half-open UTC interval `[start, end)` for queries.
- Argument order: the plan's arguments first, then `now`, then a `settings` `Pick`.

## Consequences

- Pure, deterministic functions; no fake timers needed in domain tests.
- Sub-second parts are dropped. Up to 1 s per entry is lost or gained; negligible and consistent.
- Zone handling depends on the runtime's ICU data (full ICU in Node 22 and evergreen browsers).

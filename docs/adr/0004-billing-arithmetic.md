# ADR 0004 — Billing arithmetic

**Status:** Accepted · **Date:** 2026-12-16 · **Phase:** 1

## Context

PLAN section 1: amount = billable hours x effective rate, integer cents, optional rounding "up to 6 / 15 / 30 minutes" per entry. The rounding direction, cent rounding mode, and the currency of the fallback rate were open.

## Decision

- **Duration rounding** (`roundDuration`): `none` keeps the seconds; `6 | 15 | 30` rounds **up** to the next multiple of N minutes. Exact multiples and `0` are unchanged. Applied per entry, for billing only.
- **Amount** (`billableAmount({ seconds, rateCents, rounding })`): `roundDuration` first, then `billed * rateCents / 3600` rounded to a whole cent **half up**, using integer arithmetic only. Input over `Number.MAX_SAFE_INTEGER` is a `RangeError`. It takes numbers, not an entry, so it has no knowledge of the `billable` flag or rate lookup.
- **Totals** are the sum of per-entry amounts (each already rounded to cents), like invoice lines. An entry crossing midnight is billed as one entry, not per day slice.
- **Effective rate carries its currency**: a project rate comes with `project.currency`; the fallback `settings.defaultRateCents` comes with `settings.currency`. `hourlyRateCents: 0` is a real rate, not "unset".

## Consequences

- Rounding up favours the biller, as usual for time-tracking tools; with `none` nothing changes.
- A report total may differ by a few cents from "total hours x rate"; this is expected and matches what an invoice shows.
- Mixed currencies in one report must be grouped by currency (Phase 5), never summed.

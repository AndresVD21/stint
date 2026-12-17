# ADR 0006 — Snapshot the currency with the rate (proposed)

**Status:** Proposed — needs the user's confirmation; not in the Phase 1 contracts · **Date:** 2026-12-16

## Context

PLAN section 1 snapshots `rateCentsSnapshot` on an entry when it stops, so later rate changes do not rewrite past invoices. The currency is not snapshotted. If a project's currency changes later (or the default currency, for entries without a project rate), old entries would be billed in the new currency with the old number.

## Proposal

Add `currencySnapshot?: CurrencyCode` to `TimeEntry`, set by `stopEntry` from `effectiveRate(...).currency`, together with `rateCentsSnapshot`. Billing reads the pair; entries without a snapshot (running) use the current effective rate.

## Consequences

- Changes the data model in PLAN section 1, so it needs approval before Phase 5 (billing reports) at the latest. Phase 1 and 2 are not blocked: adding an optional field later needs no migration for existing rows.
- Alternative: forbid changing a project's currency once it has entries (UI rule in Phase 3).

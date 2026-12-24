# ADR 0008 — End the entry first, then ask

**Status:** Accepted · **Date:** 2026-12-22 · **Phase:** 2 · **Changes:** ADR 0005 (the `'ask'` consequence and the end used by Keep)

## Context

ADR 0005 says that with `idleAction: 'ask'` the entry keeps running and the stop is saved only once the user confirms. If the page closes before that, the pending stop is lost, or every total must know that this running entry is "really" paused. Either can count idle time, which PLAN section 1 forbids without an explicit choice.

"Keep the 47 min" also needs a fixed end. If the banner waits for two hours while the user works, "extend to now" would add more than the label says. It could also overlap an entry started in the meantime.

## Decision

- **Both modes save the ended entry at once**, together with an `AwayNotice` (entry, mode, reason, `stoppedAt`, `returnedAt`) in the same transaction. The notice survives reloads and closed tabs, and stays until the user answers or a newer idle stop replaces it.
- **`'stop'`** offers Resume (new entry) and Keep (longer entry, timer stays stopped).
- **`'ask'`** also offers **Keep going**: the same entry runs again as if it had never stopped (`reopenEntry`). It is available only while nothing else runs.
- **Keep ends at `returnedAt`**, the first sign of the user being back (after sleep: the waking; for a notice from before: opening the app), or at the start of the next entry if that is earlier (`keepableUntil`). It never touches a running entry.

## Consequences

- An unanswered question never counts idle time, and no total needs a special case.
- "One running timer" holds in every state.
- `IdleResolution.action` means: persist `entry` in both modes; `action` only selects the choices shown.
- Keep going removes the rate snapshot; the entry gets a new one when it stops.

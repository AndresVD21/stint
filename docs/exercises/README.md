# Hands-on exercises

In each phase you write the pieces that carry its key Angular concept. Agents build everything around them and **never write the solution for you**.

## Status

| ID  | Phase | Exercise                                                                          | Mode   | Status                                                        |
| --- | ----- | --------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------- |
| E0  | 0     | [`DurationPipe` + lazy `/settings` route](E0-duration-pipe-and-settings-route.md) | Guided | ✅ Done                                                       |
| E1  | 1     | [`roundDuration` + `billableAmount` (TDD)](E1-billing-rounding-tdd.md)            | Guided | ✅ Done (`billableAmount` and edge-case test solutions shown) |
| E2a | 2     | [`TimerStore` core](E2a-timer-store.md)                                           | Guided | ⬜ Not started                                                |
| E2b | 2     | [Tab-title `effect` + `ElapsedDisplay`](E2b-tab-title-and-elapsed-display.md)     | Guided | ⬜ Not started                                                |
| E3  | 3     | Project form (Signal Forms) + route-bound detail                                  | Guided | ⬜ Not started                                                |
| E4  | 4     | Inline-edit row (`linkedSignal`)                                                  | Guided | ⬜ Not started                                                |
| E5  | 5     | SVG bar chart + range ↔ query params                                              | Guided | ⬜ Not started                                                |
| E6  | 6     | `httpResource` + auth interceptor                                                 | Guided | ⬜ Not started                                                |
| E7  | 7     | Cross-tab sync with `BroadcastChannel`                                            | Guided | ⬜ Not started                                                |

Status values: ⬜ Not started · 🟡 In progress · 🔍 In review · ✅ Done · ⏭ Skipped

## Modes

- **Guided:** stub files and a failing spec are ready; hints available.
- **Open:** you get only the contract (types and signatures) and the acceptance criteria. You write the tests too.
- **Skip:** an agent implements it, and the tutor writes a line-by-line walkthrough for you to read instead.

Change the mode in the table above before the phase starts.

## The loop

1. **Read** `E<id>-<slug>.md`: goal, short concept primer, files to touch, acceptance criteria.
2. **Run** the spec. It fails:
   ```bash
   npx nx run <project>:exercise
   ```
3. **Write** the code in the files marked `// HANDS-ON E<id>`. Use the official docs first. Open a hint only when stuck, one level at a time.
4. **Pass** the spec, then set the status to 🔍.
5. **Ask for a review** (in Claude Code: "angular-tutor, review E2a"). You get what's good, what's not idiomatic and why, and one or two optional improvements. Your code is not rewritten unless you ask.
6. **Done:** the tutor renames `*.exercise.spec.ts` to `*.spec.ts` so it joins CI, sets ✅, and adds a "Compare with" section to the exercise file showing an alternative solution.

## Rules for agents (also in CLAUDE.md)

- Code marked `// HANDS-ON E<id>` and its exercise spec belong to the user while the status is not ✅ or ⏭. Don't implement it, "fix" it, or put the answer in comments or commit messages.
- If your work depends on it, code against its interface and use a fake in your tests.
- Answer questions about an exercise with explanations and the hint ladder, not with the solution.

## Exercise file template

```markdown
# E<id> — <title>

**Phase:** N · **Time:** ~X min · **Mode:** Guided
**Concept:** <one line>

## Why this matters in the app

<2–3 sentences: what breaks or can't exist without this piece>

## Concept primer

<short explanation + a tiny unrelated example; link to angular.dev>

## Your task

Files:

- `libs/.../file.ts` — marked `// HANDS-ON E<id>`
  Contract (don't change the signatures):
  <the types/signatures>

## Acceptance criteria

- [ ] <criterion — each one maps to a test in the exercise spec>

Run: `npx nx run <project>:exercise`

## Hints

<details><summary>Hint 1 — direction</summary>...</details>
<details><summary>Hint 2 — the API to use</summary>...</details>
<details><summary>Hint 3 — the shape of the solution (no full code)</summary>...</details>

## Stretch (optional)

<one extra challenge>

## Compare with (added after review)
```

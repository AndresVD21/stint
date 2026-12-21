# Stint — conventions for every agent

The plan lives in `docs/PLAN.md`. Read it before starting work. Domain rules in its section 1 are binding; propose an ADR (`docs/adr/`) to change them.

## Monorepo

- Nx 24 workspace, Angular 22, pnpm. Apps in `apps/`, libraries in `libs/`. Run tasks with `pnpm exec nx <target> <project>`, or `pnpm exec nx affected -t lint test build`.
- pnpm only runs install scripts for packages listed under `allowBuilds` in `pnpm-workspace.yaml`. If a new dependency needs one, add it there (`pnpm approve-builds <pkg>`).
- Path aliases live in `tsconfig.base.json` (`paths`, no `baseUrl`: TypeScript 6 deprecates it).
- Dependency direction is enforced by tags: `domain` ← `data-access` / `ui` ← `feature-*` ← `app`. Never disable the boundary lint rule.
- Import libraries through their public `index.ts` only (`@tt/domain`, `@tt/data-access`, `@tt/ui`, ...).

## Working agreement

- **Phases:** the architect writes the phase spec with its open questions, then stop for the user's approval. After that, build everything except the user's exercises and open a draft PR.
- **Scope:** do what was asked. If you notice other work worth doing, list it at the end and leave it alone.
- **Checks:** test what you changed once, then run the full suite once at the end. Don't re-run passing checks. For billing, idle rules and data migrations, check as much as you need to.
- **New screens:** before the user sees one, a fresh agent that didn't build it compares phone and desktop screenshots with `docs/design/BRIEF.md`. Two rounds at most; report what is still weak.

## Ownership

Each agent in `.claude/agents/` owns specific paths (see the table in PLAN.md section 3). Edit outside your paths only if the orchestrator asks; otherwise report what is needed.

## Hands-on exercises (applies to every agent and the main session)

This project is a learning project. The user writes the pieces listed in `docs/exercises/README.md`.

- Code marked `// HANDS-ON E<id>` and its `*.exercise.spec.ts` belong to the user until the exercise is ✅ Done or ⏭ Skipped. Never implement, "fix" or complete it, and never put the answer in comments, commit messages, PR text or chat.
- If your work depends on an open exercise, code against its interface and use a fake in your tests.
- If the user asks about an exercise, explain the concept and give hints one level at a time. After two stuck rounds, the tutor offers the full solution. Give it only when the user asks for it or accepts that offer.

## Angular

- Latest Angular, zoneless, standalone, `OnPush`, `inject()`.
- Signals for state; `input()` / `output()` / `model()`; `@if` / `@for` (with `track`) / `@switch` / `@let` / `@defer`.
- No `NgModule`s, no `*ngIf` / `*ngFor`, no decorator inputs/outputs, no Zone.js.
- State lives in plain signal services (one store per area, no NgRx): private writable signals, public `.asReadonly()`/`computed`, mutations only through store methods.
- Time comes from the `CLOCK` injection token, never `Date.now()` / `new Date()` directly.

## Styling

- No Angular Material or other component library. Tailwind v4 with project tokens only (`libs/ui/src/styles/theme.css`), Angular Aria + CDK for behavior.
- Visual rules and anti-goals: `docs/design/BRIEF.md`. Mockups: `docs/design/mockups/`. Component specs: `docs/design/components.md`.

## Data

- Durations: integer seconds. Money: integer cents. Timestamps: UTC ISO strings.
- Rates live on projects (tasks inherit). Idle time is never counted unless the user explicitly keeps it.
- Business rules live in `libs/domain`; components and stores call them.

## Testing

- Vitest for unit tests, test-first in `libs/domain`. Playwright for e2e with a controlled clock.
- `apps/web` uses Angular's own Vitest runner (`@angular/build:unit-test`); libraries use the Analog Vitest plugin (`vite.config.mts`), because Angular's runner needs buildable libraries. Test code is the same in both: TestBed + Vitest APIs.
- `*.exercise.spec.ts` files are excluded from `test` and run with the `exercise` target of each project.
- A slice is done when its tests and lint pass and the Vercel preview deploy is green.

## Git

- One branch per slice: `phase-N/<agent>/<topic>`. Parallel agents use separate worktrees.
- Small PRs; each PR names the phase and the acceptance criteria it covers.

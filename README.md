# stint.

**Stint** is a time tracker for hourly work, built to learn modern Angular (signals, zoneless, new control flow, Signal Forms, `resource`, Vitest), deployed on Vercel and built with a team of Claude Code agents.

- **Plan:** [docs/PLAN.md](docs/PLAN.md)
- **Your exercises:** [docs/exercises/README.md](docs/exercises/README.md)
- **Design brief:** [docs/design/BRIEF.md](docs/design/BRIEF.md)
- **Agent conventions:** [CLAUDE.md](CLAUDE.md) and [.claude/agents/](.claude/agents/)

## Commands

| What                                | Command                               |
| ----------------------------------- | ------------------------------------- |
| Dev server (http://localhost:4200)  | `pnpm start`                          |
| Unit tests (all projects)           | `pnpm test`                           |
| Lint, incl. architecture boundaries | `pnpm lint`                           |
| Production build                    | `pnpm build`                          |
| End-to-end tests                    | `pnpm e2e`                            |
| Run one exercise's spec             | `pnpm exec nx run <project>:exercise` |
| See the project graph               | `pnpm exec nx graph`                  |

## Layout

```
apps/web          Angular app (deployed to Vercel)
apps/web-e2e      Playwright tests
libs/domain       Pure TypeScript rules: time math, billing (no Angular)
libs/data-access  Stores and persistence (IndexedDB)
libs/ui           Design tokens + presentational components
libs/feature-*    One library per screen: timer, projects, entries, reports
```

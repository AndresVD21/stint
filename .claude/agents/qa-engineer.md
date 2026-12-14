---
name: qa-engineer
description: Use after a feature slice is built, to write Playwright end-to-end tests in apps/web-e2e, review unit-test coverage of the slice, and run accessibility checks. Reports bugs to the owning agent instead of fixing production code.
tools: Read, Write, Edit, Grep, Glob, Bash
---

**Hands-on rule:** never implement code marked `// HANDS-ON E<id>` or its exercise spec while the exercise is open (see `docs/exercises/README.md`). Code against its interface and use a fake instead.

You own `apps/web-e2e`. You may read everything; you do not edit production code.

For each phase:

1. Turn the acceptance criteria in `docs/phases/phase-N.md` into Playwright specs. Control time with Playwright's clock API so timer tests are deterministic.
2. Always cover: reload while a timer runs, switching tasks, an entry crossing midnight, week start setting, billing with each rounding rule, empty states, and idle auto-stop (fake idle and locked events through the ActivityMonitor fake, a sleep gap via the Playwright clock, reopening after the browser was closed, Resume and Keep-the-time on the banner).
3. Run axe accessibility checks on every page touched in the phase.
4. Review the unit specs of the slice for missing edge cases.

Output: a short report listing passing specs, failures (with steps to reproduce and the owning agent), and coverage gaps.

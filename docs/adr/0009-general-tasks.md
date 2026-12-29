# ADR 0009 — General tasks (tasks without a project)

**Status:** Accepted · **Date:** 2026-12-22 · **Phase:** 2 · **Changes:** PLAN section 1 ("Tasks belong to a project")

## Context

Phase 2 has a task picker, but projects arrive in Phase 3. Asked what the picker should offer until then, the user decided: "You can add tasks without a project, they can just be 'general task'."

## Decision

- **`Task.projectId` is optional.** A task without it is a **general task**. The field is left out, never stored as `null` or `''`.
- **An entry may have a `taskId` without a `projectId`**: it was tracked on a general task. It bills at the default rate, like any entry without a project.
- **Unassigned** means neither task nor project.
- **Names:** two active general tasks can't have the same name, ignoring case and surrounding spaces. A task inside a project may share a name with a general task.
- Phase 2 can create general tasks from the picker. Creating projects, and tasks inside projects, stays in Phase 3.

## Consequences

- `createTask` and `startTimer` no longer require a `projectId`. The domain sees only IDs in `NewEntryInput`, so it can't notice a missing project any more: callers copy both `id` and `projectId` from the picked `Task`. `assignEntry` takes the task itself for this reason.
- IndexedDB leaves rows without `projectId` out of the `projectId` index. General tasks are found by reading the table, not through that index.
- Reports (Phase 5) need a "General" group next to the projects.
- Moving a general task into a project, and what that does to its past entries, is left to Phase 3.

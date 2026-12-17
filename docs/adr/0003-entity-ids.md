# ADR 0003 — Entity IDs

**Status:** Accepted · **Date:** 2026-12-16 · **Phase:** 1

## Context

Projects, tasks and entries need IDs that work offline in IndexedDB now and on a server in Phase 6, and that can be created on several devices without collisions.

## Decision

- IDs are **UUID v4 strings**, created by `createId()` with the standard `crypto.randomUUID()` global (browsers and Node 19+).
- `createId()` is the only impure function in `libs/domain`. Factories and `startTimer` receive the ID as an argument (`ctx.id`), so they stay pure and tests use fixed IDs.
- ID types (`ProjectId`, `TaskId`, `EntryId`) are plain `string` aliases, not branded types.
- Ordering never relies on the ID; sort by `start` / `createdAt`.

## Consequences

- Offline creation and later sync (Phase 6) need no ID remapping.
- No compile-time protection against passing a task ID where a project ID is expected; accepted for simpler fakes and fixtures.

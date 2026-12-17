import { normalizeInstant, requireText } from '../internal/validate';
import type { ProjectId, TaskId } from './ids';
import type { IsoUtc } from './primitives';
import type { CreateContext } from './project';

/** A task belongs to one project and bills at that project's rate (no own rate). */
export interface Task {
  readonly id: TaskId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly archived: boolean;
  readonly createdAt: IsoUtc;
}

export interface NewTaskInput {
  readonly projectId: ProjectId;
  readonly name: string;
}

/**
 * Builds a new, non-archived task with `createdAt = now`. Trims `name`.
 * Throws `RangeError` if the trimmed name or `projectId` is empty.
 */
export function createTask(input: NewTaskInput, ctx: CreateContext): Task {
  const name = requireText(input.name, 'Task name');
  requireText(input.projectId, 'Task projectId');
  return {
    id: ctx.id,
    projectId: input.projectId,
    name,
    archived: false,
    createdAt: normalizeInstant(ctx.now),
  };
}

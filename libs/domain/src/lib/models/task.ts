import { normalizeInstant, requireText } from '../internal/validate';
import type { ProjectId, TaskId } from './ids';
import type { IsoUtc } from './primitives';
import type { CreateContext } from './project';

/**
 * A task has no rate of its own. In a project it bills at that project's rate;
 * without one it is a general task and bills at the default rate (ADR 0009).
 */
export interface Task {
  readonly id: TaskId;
  /** Absent (never `null` or blank) for a general task. */
  readonly projectId?: ProjectId;
  readonly name: string;
  readonly archived: boolean;
  readonly createdAt: IsoUtc;
}

export interface NewTaskInput {
  /** Leave out for a general task. */
  readonly projectId?: ProjectId;
  readonly name: string;
}

/**
 * Builds a new, non-archived task with `createdAt = now`. Trims `name`.
 * Without `projectId` it builds a general task: the result has no `projectId` key.
 * Throws `RangeError` if the trimmed name is empty, or `projectId` is given but blank.
 */
export function createTask(input: NewTaskInput, ctx: CreateContext): Task {
  const name = requireText(input.name, 'Task name');
  const { projectId } = input;
  if (projectId !== undefined) requireText(projectId, 'Task projectId');
  return {
    id: ctx.id,
    ...(projectId !== undefined ? { projectId } : {}),
    name,
    archived: false,
    createdAt: normalizeInstant(ctx.now),
  };
}

/** Two general task names are the same if their keys are equal. */
function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * The non-archived general task whose name equals `name`, ignoring case and
 * surrounding spaces (ADR 0009). `undefined` if there is none or `name` is blank.
 * Tasks inside projects never match.
 */
export function findGeneralTask(
  tasks: readonly Task[],
  name: string,
): Task | undefined {
  const wanted = nameKey(name);
  if (wanted === '') return undefined;
  return tasks.find(
    (task) =>
      task.projectId === undefined &&
      !task.archived &&
      nameKey(task.name) === wanted,
  );
}

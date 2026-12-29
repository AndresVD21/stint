import type { NewEntryInput, Task } from '@tt/domain';

/**
 * What to start for a picked task. Always carries the task's project, because
 * the project decides the rate; a general task has none (ADR 0009).
 */
export function newEntryFor(task: Task): NewEntryInput {
  return task.projectId === undefined
    ? { taskId: task.id }
    : { taskId: task.id, projectId: task.projectId };
}

import type { Project } from '../models/project';
import type { Task } from '../models/task';
import type { TimeEntry } from '../models/time-entry';

/**
 * Adds `task` to an unassigned entry, running or ended. Sets `taskId`, and
 * `projectId` when the task has one (no `projectId` key for a general task).
 * `project` is the task's project; omit it for a general or deleted one.
 *
 * Rate of an ended entry: `rateCentsSnapshot` becomes `project.hourlyRateCents`
 * when the project has its own rate (`0` included). Otherwise the snapshot
 * stays, because it already holds the default rate. A running entry gets no
 * snapshot until it stops.
 *
 * Returns a new object. Throws `Error` if the entry already has a `taskId` or
 * `projectId`, or if `project` is given and its `id` differs from `task.projectId`.
 */
export function assignEntry(
  entry: TimeEntry,
  task: Pick<Task, 'id' | 'projectId'>,
  project?: Pick<Project, 'id' | 'hourlyRateCents' | 'currency'>,
): TimeEntry {
  if (entry.taskId !== undefined || entry.projectId !== undefined) {
    throw new Error(`Entry ${entry.id} already has a task or project`);
  }
  if (project && project.id !== task.projectId) {
    throw new Error(
      `Rate project ${project.id} is not the project of the task`,
    );
  }
  // `!= null`: rows read from storage may carry `null` for "no rate".
  const newRate =
    entry.end !== null && project?.hourlyRateCents != null
      ? { rateCentsSnapshot: project.hourlyRateCents }
      : {};
  return {
    ...entry,
    taskId: task.id,
    ...(task.projectId !== undefined ? { projectId: task.projectId } : {}),
    ...newRate,
  };
}

import { computed, inject, Injectable, type Signal } from '@angular/core';
import {
  createId,
  createTask,
  findGeneralTask,
  type Project,
  type Task,
} from '@tt/domain';
import { DATABASE } from '../storage/database';
import { watchSignal } from '../storage/watch-signal';
import { CLOCK } from '../time/clock';

export interface TaskGroup {
  /** `null` for the general tasks (ADR 0009). */
  readonly project: Project | null;
  readonly tasks: readonly Task[];
}

@Injectable({ providedIn: 'root' })
export class ProjectsStore {
  private readonly database = inject(DATABASE);
  private readonly clock = inject(CLOCK);
  private readonly stored = watchSignal(async ({ projects, tasks }) => ({
    projects: await projects.all(),
    tasks: await tasks.all(),
  }));

  /**
   * General tasks first, then projects by name; tasks by name in each group.
   * Leaves out archived tasks and projects, and groups without tasks.
   */
  readonly groups: Signal<readonly TaskGroup[]> = computed(() => {
    const { projects, tasks } = this.stored() ?? { projects: [], tasks: [] };
    const active = tasks.filter((task) => !task.archived).sort(byName);
    const activeProjects = projects
      .filter((project) => !project.archived)
      .sort(byName);

    return [null, ...activeProjects]
      .map((project) => ({
        project,
        tasks: active.filter((task) => task.projectId === project?.id),
      }))
      .filter((group) => group.tasks.length > 0);
  });

  /**
   * Creates a general task. If one with that name exists (domain
   * `findGeneralTask`), returns it instead; the check and the write share one
   * transaction. Rejects with `RangeError` for a blank name.
   */
  createGeneralTask(name: string): Promise<Task> {
    return this.database.write(async ({ tasks }) => {
      const existing = findGeneralTask(await tasks.all(), name);
      if (existing) {
        return existing;
      }
      const task = createTask(
        { name },
        { id: createId(), now: this.clock.read() },
      );
      await tasks.add(task);
      return task;
    });
  }
}

function byName(a: { readonly name: string }, b: { readonly name: string }) {
  return a.name.localeCompare(b.name);
}

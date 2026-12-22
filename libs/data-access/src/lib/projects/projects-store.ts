import { Injectable, type Signal } from '@angular/core';
import type { Project, Task } from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';

export interface TaskGroup {
  /** `null` for the general tasks (ADR 0009). */
  readonly project: Project | null;
  readonly tasks: readonly Task[];
}

@Injectable({ providedIn: 'root' })
export class ProjectsStore {
  /**
   * General tasks first, then projects by name; tasks by name in each group.
   * Leaves out archived tasks and projects, and groups without tasks.
   */
  readonly groups: Signal<readonly TaskGroup[]> = notImplemented();

  /**
   * Creates a general task. If one with that name exists (domain
   * `findGeneralTask`), returns it instead; the check and the write share one
   * transaction. Rejects with `RangeError` for a blank name.
   */
  createGeneralTask(name: string): Promise<Task> {
    return notImplemented(name);
  }
}

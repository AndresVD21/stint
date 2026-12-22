import { inject, Injectable } from '@angular/core';
import type { TimeEntry } from '@tt/domain';
import { DATABASE } from '../storage/database';
import { projectOf } from '../storage/project-of';
import type { TimerGate, TimerState } from './timer-gate';

/** `TimerGate` on the stored data: one transaction per change (ADR 0007). */
@Injectable()
export class DatabaseTimerGate implements TimerGate {
  private readonly database = inject(DATABASE);

  change(
    decide: (state: TimerState) => readonly TimeEntry[],
  ): Promise<TimeEntry | null> {
    return this.database.write(async (repos) => {
      const running = await repos.entries.running();
      const runningProject = running && (await projectOf(running, repos));

      const changed = decide({
        running,
        ...(runningProject ? { runningProject } : {}),
        settings: await repos.settings.get(),
      });
      await repos.entries.save(changed);

      return repos.entries.running();
    });
  }
}

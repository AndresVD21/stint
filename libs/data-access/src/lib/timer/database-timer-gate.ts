import { inject, Injectable } from '@angular/core';
import type { TimeEntry } from '@tt/domain';
import { DATABASE } from '../storage/database';
import type { TimerGate, TimerState } from './timer-gate';

/** `TimerGate` on the stored data: one transaction per change (ADR 0007). */
@Injectable()
export class DatabaseTimerGate implements TimerGate {
  private readonly database = inject(DATABASE);

  change(
    decide: (state: TimerState) => readonly TimeEntry[],
  ): Promise<TimeEntry | null> {
    return this.database.write(async ({ entries, projects, settings }) => {
      const running = await entries.running();
      const runningProject =
        running?.projectId === undefined
          ? undefined
          : await projects.get(running.projectId);

      const changed = decide({
        running,
        ...(runningProject ? { runningProject } : {}),
        settings: await settings.get(),
      });
      await entries.save(changed);

      return entries.running();
    });
  }
}

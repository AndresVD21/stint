import { computed, inject, Injectable, type Signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import {
  assignEntry,
  localDateOf,
  splitByLocalDay,
  startOfLocalDay,
  type EntryId,
  type IsoUtc,
  type Project,
  type Seconds,
  type Task,
  type TaskId,
  type TimeEntry,
} from '@tt/domain';
import { EMPTY, switchMap } from 'rxjs';
import { SettingsStore } from '../settings/settings-store';
import { DATABASE } from '../storage/database';
import { projectOf } from '../storage/project-of';
import { storageSignal } from '../storage/watch-signal';
import { CLOCK } from '../time/clock';

/** `task` without `project`: a general task. Neither: unassigned. */
export interface TodayRow {
  readonly entry: TimeEntry;
  /** Only the part of the entry that falls on today. */
  readonly seconds: Seconds;
  readonly project?: Project;
  readonly task?: Task;
}

@Injectable({ providedIn: 'root' })
export class EntriesStore {
  private readonly database = inject(DATABASE);
  private readonly clock = inject(CLOCK);
  private readonly settings = inject(SettingsStore).settings;

  private readonly timezone = computed(() => this.settings()?.timezone);
  private readonly dayStart = computed<IsoUtc | undefined>(() => {
    const timezone = this.timezone();
    return (
      timezone &&
      startOfLocalDay(localDateOf(this.clock.now(), timezone), timezone)
    );
  });

  private readonly stored = storageSignal(
    toObservable(this.dayStart).pipe(
      switchMap((dayStart) =>
        dayStart
          ? this.database.watch(async ({ entries, projects, tasks }) => {
              const ended = await entries.endedAfter(dayStart);
              const running = await entries.running();
              return {
                entries: running ? [running, ...ended] : ended,
                projects: new Map(
                  (await projects.all()).map((item) => [item.id, item]),
                ),
                tasks: new Map(
                  (await tasks.all()).map((item) => [item.id, item]),
                ),
              };
            })
          : EMPTY,
      ),
    ),
  );

  /** `false` until the first read: `today` is empty then, which doesn't mean nothing was tracked. */
  readonly loaded: Signal<boolean> = computed(
    () => this.stored() !== undefined,
  );

  /** Entries that overlap today in the settings' time zone, newest first, the running one included. */
  readonly today: Signal<readonly TodayRow[]> = computed(() => {
    const stored = this.stored();
    const timezone = this.timezone();
    if (!stored || !timezone) {
      return [];
    }
    const now = this.clock.now();
    const today = localDateOf(now, timezone);

    return stored.entries
      .flatMap((entry): TodayRow[] => {
        // Right after midnight `stored` still holds yesterday's entries: they have no slice today.
        const slice = splitByLocalDay(entry, timezone, now).find(
          ({ day }) => day === today,
        );
        if (!slice && entry.end !== null) {
          return [];
        }
        const project =
          entry.projectId === undefined
            ? undefined
            : stored.projects.get(entry.projectId);
        const task =
          entry.taskId === undefined
            ? undefined
            : stored.tasks.get(entry.taskId);
        return [
          {
            entry,
            seconds: slice?.seconds ?? 0,
            ...(project ? { project } : {}),
            ...(task ? { task } : {}),
          },
        ];
      })
      .sort((a, b) => newestFirst(a.entry, b.entry));
  });

  /** Sum of `today`'s `seconds`. */
  readonly todayTotal: Signal<Seconds> = computed(() =>
    this.today().reduce((total, row) => total + row.seconds, 0),
  );

  /**
   * Assigns an unassigned entry to a task (domain `assignEntry`). Reads the
   * task and its project in the same transaction. Rejects if the entry or task
   * doesn't exist, or the entry is already assigned.
   */
  assign(id: EntryId, taskId: TaskId): Promise<void> {
    return this.database.write(async (repos) => {
      const entry = await repos.entries.get(id);
      if (!entry) {
        throw new Error(`Entry ${id} does not exist`);
      }
      const task = await repos.tasks.get(taskId);
      if (!task) {
        throw new Error(`Task ${taskId} does not exist`);
      }
      const project = await projectOf(task, repos);
      await repos.entries.save([assignEntry(entry, task, project)]);
    });
  }
}

/** By start; with the same start, the running entry comes first, then the one that ended last. */
function newestFirst(a: TimeEntry, b: TimeEntry): number {
  if (a.start !== b.start) {
    return a.start < b.start ? 1 : -1;
  }
  if (a.end === b.end) {
    return 0;
  }
  return a.end === null || (b.end !== null && a.end > b.end) ? -1 : 1;
}

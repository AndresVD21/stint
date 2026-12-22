import { Injectable, type Signal } from '@angular/core';
import type {
  EntryId,
  Project,
  Seconds,
  Task,
  TaskId,
  TimeEntry,
} from '@tt/domain';
import { notImplemented } from '../internal/not-implemented';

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
  /** Entries that overlap today in the settings' time zone, newest first, the running one included. */
  readonly today: Signal<readonly TodayRow[]> = notImplemented();
  /** Sum of `today`'s `seconds`. */
  readonly todayTotal: Signal<Seconds> = notImplemented();

  /**
   * Assigns an unassigned entry to a task (domain `assignEntry`). Reads the
   * task and its project in the same transaction. Rejects if the entry or task
   * doesn't exist, or the entry is already assigned.
   */
  assign(id: EntryId, taskId: TaskId): Promise<void> {
    return notImplemented(id, taskId);
  }
}

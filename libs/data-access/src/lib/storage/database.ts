import { InjectionToken } from '@angular/core';
import type {
  EntryId,
  IsoUtc,
  Project,
  ProjectId,
  Settings,
  Task,
  TaskId,
  TimeEntry,
} from '@tt/domain';
import type { Observable } from 'rxjs';
import type { AwayNotice } from '../activity/away-store';
import type { HintId } from '../settings/hints-store';

export interface EntriesRepository {
  get(id: EntryId): Promise<TimeEntry | undefined>;
  running(): Promise<TimeEntry | null>;
  /** Ended entries whose end is after `instant`. The running entry is not included. */
  endedAfter(instant: IsoUtc): Promise<TimeEntry[]>;
  /**
   * Adds or replaces entries by `id`, in any order. If an `id` appears twice,
   * the last one counts. Rejects if more than one entry would be running.
   */
  save(entries: readonly TimeEntry[]): Promise<void>;
}

export interface ProjectsRepository {
  get(id: ProjectId): Promise<Project | undefined>;
  all(): Promise<Project[]>;
}

export interface TasksRepository {
  get(id: TaskId): Promise<Task | undefined>;
  /** Every task, general and archived ones included. */
  all(): Promise<Task[]>;
  add(task: Task): Promise<void>;
}

export interface SettingsRepository {
  /** Always there: the row is created when the database opens. */
  get(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
}

export interface StateRepository {
  awayNotice(): Promise<AwayNotice | null>;
  /** `null` removes the notice. */
  saveAwayNotice(notice: AwayNotice | null): Promise<void>;
  dismissedHints(): Promise<readonly HintId[]>;
  saveDismissedHints(ids: readonly HintId[]): Promise<void>;
}

export interface Repositories {
  readonly entries: EntriesRepository;
  readonly projects: ProjectsRepository;
  readonly tasks: TasksRepository;
  readonly settings: SettingsRepository;
  readonly state: StateRepository;
}

/**
 * How the gate and the stores reach storage. Internal to this library, so
 * Phase 6 can replace the implementation.
 */
export interface Database {
  /**
   * Runs `work` in one transaction over all repositories. Transactions run one
   * after another, across tabs too. If `work` rejects, nothing is saved.
   * Inside `work`, await only repository calls: IndexedDB commits as soon as a
   * transaction has nothing to do, so awaiting anything else ends it early.
   */
  write<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
  /**
   * Emits the result of `query`, and again whenever the data it read changes, in any tab.
   * `query` runs in one read transaction: await only repository calls.
   */
  watch<T>(query: (repos: Repositories) => Promise<T>): Observable<T>;
}

export const DATABASE = new InjectionToken<Database>('DATABASE');

import { computed, signal, type Provider } from '@angular/core';
import {
  ACTIVITY_MONITOR,
  AwayStore,
  CLOCK,
  EntriesStore,
  FakeActivityMonitor,
  FakeClock,
  FakeTimer,
  HintsStore,
  ProjectsStore,
  SettingsStore,
  TIMER,
  TimerRuntime,
  type AwayNotice,
  type HintId,
  type TaskGroup,
  type TodayRow,
} from '@tt/data-access';
import {
  defaultSettings,
  type EntryId,
  type IsoUtc,
  type Settings,
  type Task,
  type TaskId,
} from '@tt/domain';

type Public<T> = Pick<T, keyof T>;

export class FakeTimerRuntime implements Public<TimerRuntime> {
  readonly ready = signal(true);
  readonly storageError = signal(false);
}

export class FakeEntriesStore implements Public<EntriesStore> {
  readonly loaded = signal(true);
  readonly today = signal<readonly TodayRow[]>([]);
  readonly todayTotal = computed(() =>
    this.today().reduce((total, row) => total + row.seconds, 0),
  );
  readonly assignments: (readonly [EntryId, TaskId])[] = [];

  async assign(id: EntryId, taskId: TaskId): Promise<void> {
    this.assignments.push([id, taskId]);
  }
}

export class FakeProjectsStore implements Public<ProjectsStore> {
  readonly groups = signal<readonly TaskGroup[]>([]);
  readonly createdNames: string[] = [];

  /** The new task has the id `new-{name}`. Doesn't add it to `groups`. */
  async createGeneralTask(name: string): Promise<Task> {
    this.createdNames.push(name);
    return {
      id: `new-${name}`,
      name,
      archived: false,
      createdAt: '2026-01-15T09:00:00.000Z',
    };
  }
}

export class FakeAwayStore implements Public<AwayStore> {
  readonly notice = signal<AwayNotice | null>(null);
  readonly stoppedTask = signal<Task | null>(null);
  readonly keepableUntil = signal<IsoUtc | null>(null);
  readonly canKeepGoing = signal(true);
  readonly answers: string[] = [];

  resume = () => this.answer('resume');
  keep = () => this.answer('keep');
  keepGoing = () => this.answer('keepGoing');
  dismiss = () => this.answer('dismiss');

  private async answer(choice: string): Promise<void> {
    this.answers.push(choice);
    this.notice.set(null);
  }
}

export class FakeHintsStore implements Public<HintsStore> {
  readonly dismissed = signal<ReadonlySet<HintId> | undefined>(new Set());

  async dismiss(id: HintId): Promise<void> {
    this.dismissed.update((ids) => new Set([...(ids ?? []), id]));
  }
}

export class FakeSettingsStore implements Public<SettingsStore> {
  readonly settings = signal<Settings | undefined>(defaultSettings('UTC'));

  async updateIdle(
    patch: Partial<Pick<Settings, 'idleThresholdMinutes' | 'idleAction'>>,
  ): Promise<void> {
    this.settings.update((settings) => settings && { ...settings, ...patch });
  }
}

/** Everything the UI reads from `@tt/data-access`, in memory. For tests only. */
export class FakeData {
  readonly clock: FakeClock;
  readonly timer = new FakeTimer();
  readonly monitor = new FakeActivityMonitor();
  readonly runtime = new FakeTimerRuntime();
  readonly entries = new FakeEntriesStore();
  readonly projects = new FakeProjectsStore();
  readonly away = new FakeAwayStore();
  readonly hints = new FakeHintsStore();
  readonly settings = new FakeSettingsStore();

  constructor(now: IsoUtc = '2026-01-15T15:00:00.000Z') {
    this.clock = new FakeClock(now);
  }

  readonly providers: Provider[] = [
    { provide: CLOCK, useFactory: () => this.clock },
    { provide: TIMER, useValue: this.timer },
    { provide: ACTIVITY_MONITOR, useValue: this.monitor },
    { provide: TimerRuntime, useValue: this.runtime },
    { provide: EntriesStore, useValue: this.entries },
    { provide: ProjectsStore, useValue: this.projects },
    { provide: AwayStore, useValue: this.away },
    { provide: HintsStore, useValue: this.hints },
    { provide: SettingsStore, useValue: this.settings },
  ];
}

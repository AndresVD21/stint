import 'fake-indexeddb/auto'; // first: Dexie looks for IndexedDB when it loads
import {
  createEnvironmentInjector,
  EnvironmentInjector,
  ErrorHandler,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createId, type Project, type Task, type TimeEntry } from '@tt/domain';
import { Dexie } from 'dexie';
import type { Observable } from 'rxjs';
import { ACTIVITY_MONITOR } from '../activity/activity-monitor';
import { AwayStore, type AwayNotice } from '../activity/away-store';
import { EntriesStore } from '../entries/entries-store';
import { ProjectsStore } from '../projects/projects-store';
import { HintsStore } from '../settings/hints-store';
import { SettingsStore } from '../settings/settings-store';
import {
  DATABASE,
  type Database,
  type Repositories,
} from '../storage/database';
import { DexieDatabase } from '../storage/dexie-database';
import { StintDb } from '../storage/stint-db';
import { StorageStatus } from '../storage/storage-status';
import { CLOCK } from '../time/clock';
import { TICKER } from '../time/system-clock';
import { TIMER } from '../timer/timer';
import { TimerRuntime } from '../timer/timer-runtime';
import { FakeActivityMonitor } from './fake-activity-monitor';
import { FakeClock } from './fake-clock';
import { FakeTimer } from './fake-timer';

/** A database whose transactions can be made to fail. */
class BreakableDatabase implements Database {
  error: Error | null = null;

  constructor(private readonly real: DexieDatabase) {}

  write<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    return this.error ? Promise.reject(this.error) : this.real.write(work);
  }

  watch<T>(query: (repos: Repositories) => Promise<T>): Observable<T> {
    return this.real.watch(query);
  }
}

/** Internal test helper: all services of one browser tab, on its own database connection. */
export class TestTab {
  readonly monitor = new FakeActivityMonitor();
  readonly timer = new FakeTimer();
  readonly errors: unknown[] = [];
  readonly database: BreakableDatabase;
  /** What the runtime last asked of the clock. */
  ticking = false;
  private closed = false;
  private readonly connection: DexieDatabase;
  private readonly injector: EnvironmentInjector;

  constructor(
    name: string,
    clock: FakeClock,
    parent: EnvironmentInjector,
    timezone: string,
  ) {
    this.connection = new DexieDatabase(name, timezone);
    this.database = new BreakableDatabase(this.connection);
    this.injector = createEnvironmentInjector(
      [
        { provide: CLOCK, useValue: clock },
        {
          provide: TICKER,
          useValue: { setTicking: (on: boolean) => (this.ticking = on) },
        },
        { provide: DATABASE, useValue: this.database },
        { provide: ACTIVITY_MONITOR, useValue: this.monitor },
        { provide: TIMER, useValue: this.timer },
        {
          provide: ErrorHandler,
          useValue: {
            handleError: (error: unknown) => this.errors.push(error),
          },
        },
        StorageStatus,
        SettingsStore,
        HintsStore,
        ProjectsStore,
        EntriesStore,
        AwayStore,
        TimerRuntime,
      ],
      parent,
    );
  }

  get away(): AwayStore {
    return this.injector.get(AwayStore);
  }
  get entries(): EntriesStore {
    return this.injector.get(EntriesStore);
  }
  get projects(): ProjectsStore {
    return this.injector.get(ProjectsStore);
  }
  get settings(): SettingsStore {
    return this.injector.get(SettingsStore);
  }
  get hints(): HintsStore {
    return this.injector.get(HintsStore);
  }
  /** Starts the runtime the first time it is read. */
  get runtime(): TimerRuntime {
    return this.injector.get(TimerRuntime);
  }

  save(...entries: TimeEntry[]): Promise<void> {
    return this.connection.write((repos) => repos.entries.save(entries));
  }

  /** The stored entry, after every write this tab has started so far. */
  entry(id: string): Promise<TimeEntry | undefined> {
    return this.connection.write((repos) => repos.entries.get(id));
  }

  running(): Promise<TimeEntry | null> {
    return this.connection.write((repos) => repos.entries.running());
  }

  notice(): Promise<AwayNotice | null> {
    return this.connection.write((repos) => repos.state.awayNotice());
  }

  close(): void {
    if (this.closed) {
      return;
    }
    this.closed = true;
    this.injector.destroy();
    this.connection.close();
  }
}

/** Writes rows that no screen can create yet. */
export async function seed(
  name: string,
  rows: { projects?: Project[]; tasks?: Task[] },
): Promise<void> {
  const db = new StintDb(name, 'UTC');
  await db.projects.bulkPut(rows.projects ?? []);
  await db.tasks.bulkPut(rows.tasks ?? []);
  db.close();
}

export function testProject(id: string, more: Partial<Project> = {}): Project {
  return {
    id,
    name: id,
    color: 'blue',
    currency: 'USD',
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...more,
  };
}

export function testTask(id: string, more: Partial<Task> = {}): Task {
  return {
    id,
    name: id,
    archived: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...more,
  };
}

/** A fresh database name and clock for each test, and tabs that close after it. */
export function setupTabs(start: string) {
  const tabs: TestTab[] = [];
  const context = {
    name: '',
    clock: new FakeClock(start),
    /** An invalid time zone makes the database fail to open. */
    open: (timezone = 'UTC'): TestTab => {
      const tab = new TestTab(
        context.name,
        context.clock,
        TestBed.inject(EnvironmentInjector),
        timezone,
      );
      tabs.push(tab);
      return tab;
    },
  };

  beforeEach(() => {
    context.name = `test-${createId()}`;
    context.clock = new FakeClock(start);
  });

  afterEach(async () => {
    tabs.splice(0).forEach((tab) => tab.close());
    await Dexie.delete(context.name);
  });

  return context;
}

import type { TimeEntry } from '@tt/domain';
import { liveQuery, type Transaction } from 'dexie';
import { Observable } from 'rxjs';
import { latestById } from '../internal/latest-by-id';
import type { Database, Repositories } from './database';
import { StintDb, type EntryRow } from './stint-db';

/** `Database` on IndexedDB. Each instance is its own connection, like a browser tab. */
export class DexieDatabase implements Database {
  private readonly db: StintDb;

  constructor(
    name = 'stint',
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone,
  ) {
    this.db = new StintDb(name, timezone);
  }

  write<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    return this.db.transaction('rw', this.db.tables, (transaction) =>
      work(createRepositories(transaction)),
    );
  }

  watch<T>(query: (repos: Repositories) => Promise<T>): Observable<T> {
    return new Observable<T>((subscriber) =>
      liveQuery(() =>
        this.db.transaction('r', this.db.tables, (transaction) =>
          query(createRepositories(transaction)),
        ),
      ).subscribe(subscriber),
    );
  }

  close(): void {
    this.db.close();
  }
}

/**
 * Bound to one transaction. Dexie would also find the current transaction by
 * itself, but it loses track after an `await` of a function that made no Dexie
 * call, and the next write would then be saved on its own.
 */
function createRepositories(transaction: Transaction): Repositories {
  const db = tablesOf(transaction);
  return {
    entries: {
      get: async (id) => {
        const row = await db.entries.get(id);
        return row && toEntry(row);
      },
      running: async () => {
        const row = await db.entries.where('running').equals(1).first();
        return row ? toEntry(row) : null;
      },
      endedAfter: async (instant) => {
        const rows = await db.entries.where('end').above(instant).toArray();
        return rows.map(toEntry);
      },
      save: async (entries) => {
        const rows = latestById(entries).map(toRow);
        // Ended rows first, so they free the unique `running` index.
        await db.entries.bulkPut(rows.filter((row) => !row.running));
        await db.entries.bulkPut(rows.filter((row) => row.running));
      },
    },
    projects: {
      get: (id) => db.projects.get(id),
      all: () => db.projects.toArray(),
    },
    tasks: {
      get: (id) => db.tasks.get(id),
      all: () => db.tasks.toArray(),
      add: async (task) => {
        await db.tasks.add(task);
      },
    },
    settings: {
      get: async () => {
        const row = await db.settings.get('app');
        if (!row) {
          throw new Error('The settings row is missing');
        }
        return row.value;
      },
      save: async (value) => {
        await db.settings.put({ key: 'app', value });
      },
    },
    state: {
      awayNotice: async () => {
        const row = await db.state.get('away');
        return row?.key === 'away' ? row.value : null;
      },
      saveAwayNotice: async (value) => {
        if (value) {
          await db.state.put({ key: 'away', value });
        } else {
          await db.state.delete('away');
        }
      },
      dismissedHints: async () => {
        const row = await db.state.get('hints');
        return row?.key === 'hints' ? row.value : [];
      },
      saveDismissedHints: async (value) => {
        await db.state.put({ key: 'hints', value });
      },
    },
  };
}

function tablesOf(
  transaction: Transaction,
): Pick<StintDb, 'projects' | 'tasks' | 'entries' | 'settings' | 'state'> {
  return {
    projects: transaction.table('projects'),
    tasks: transaction.table('tasks'),
    entries: transaction.table('entries'),
    settings: transaction.table('settings'),
    state: transaction.table('state'),
  };
}

function toRow(entry: TimeEntry): EntryRow {
  return entry.end === null ? { ...entry, running: 1 } : entry;
}

function toEntry(row: EntryRow): TimeEntry {
  const entry = { ...row };
  delete entry.running;
  return entry;
}

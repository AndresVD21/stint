import 'fake-indexeddb/auto'; // first: Dexie looks for IndexedDB when it loads
import { Injector } from '@angular/core';
import {
  createId,
  defaultSettings,
  type Project,
  type TimeEntry,
} from '@tt/domain';
import { Dexie } from 'dexie';
import { DATABASE } from '../storage/database';
import { DexieDatabase } from '../storage/dexie-database';
import { DatabaseTimerGate } from './database-timer-gate';
import type { TimerState } from './timer-gate';

const START = '2026-01-15T09:00:00.000Z';
const END = '2026-01-15T10:00:00.000Z';

function entry(id: string, more: Partial<TimeEntry> = {}): TimeEntry {
  return { id, start: START, end: null, billable: true, ...more };
}

const project: Project = {
  id: 'p1',
  name: 'Website',
  color: 'blue',
  hourlyRateCents: 5000,
  currency: 'EUR',
  archived: false,
  createdAt: START,
};

describe('DatabaseTimerGate', () => {
  let name: string;
  const connections: DexieDatabase[] = [];

  /** A gate on its own database connection, like a browser tab. */
  function openTab(): DatabaseTimerGate {
    const database = new DexieDatabase(name, 'UTC');
    connections.push(database);
    return Injector.create({
      providers: [DatabaseTimerGate, { provide: DATABASE, useValue: database }],
    }).get(DatabaseTimerGate);
  }

  /** Reads and writes rows directly, without the library's own code. */
  async function raw<T>(work: (db: Dexie) => PromiseLike<T>): Promise<T> {
    const db = await new Dexie(name).open();
    try {
      return await work(db);
    } finally {
      db.close();
    }
  }

  const storedEntries = () => raw((db) => db.table('entries').toArray());

  beforeEach(() => {
    name = `test-${createId()}`;
  });

  afterEach(async () => {
    connections.splice(0).forEach((database) => database.close());
    await Dexie.delete(name);
  });

  it('S1: a new connection finds the running entry', async () => {
    expect(await openTab().change(() => [entry('a')])).toStrictEqual(
      entry('a'),
    );
    expect(await openTab().change(() => [])).toStrictEqual(entry('a'));
  });

  it('S2: a second running entry fails and changes nothing', async () => {
    const gate = openTab();
    await gate.change(() => [entry('a')]);

    await expect(
      gate.change(() => [entry('c', { end: END }), entry('b')]),
    ).rejects.toThrow();
    expect(await storedEntries()).toEqual([{ ...entry('a'), running: 1 }]);
  });

  it('S3: of two starts at the same time, one runs and the other is ended', async () => {
    const replaceRunningWith =
      (id: string) =>
      ({ running }: TimerState): TimeEntry[] => {
        const next = entry(id);
        return running
          ? [next, { ...running, end: END, stopReason: 'switch' }]
          : [next];
      };
    await Promise.all([
      openTab().change(replaceRunningWith('a')),
      openTab().change(replaceRunningWith('b')),
    ]);

    const rows = await storedEntries();
    expect(rows).toHaveLength(2);
    expect(rows.filter((row) => row.end === null)).toHaveLength(1);
    expect(rows.filter((row) => row.stopReason === 'switch')).toHaveLength(1);
  });

  it('passes the running entry, its project and the settings', async () => {
    const gate = openTab();
    const running = entry('a', { projectId: 'p1' });
    const states: TimerState[] = [];
    const look = (state: TimerState) => {
      states.push(state);
      return [];
    };

    await gate.change(look);
    await gate.change(() => [running]);
    await gate.change(look); // the project doesn't exist
    await raw((db) => db.table('projects').add(project));
    await gate.change(look);

    const settings = defaultSettings('UTC');
    expect(states).toEqual([
      { running: null, settings },
      { running, settings },
      { running, runningProject: project, settings },
    ]);
  });

  it('saves nothing when decide throws', async () => {
    const gate = openTab();
    await gate.change(() => [entry('a')]);
    await expect(
      gate.change(() => {
        throw new Error('no');
      }),
    ).rejects.toThrow('no');
    expect(await gate.change(() => [])).toEqual(entry('a'));
  });

  it('resolves to null when nothing runs afterwards', async () => {
    const gate = openTab();
    await gate.change(() => [entry('a')]);
    expect(await gate.change(() => [entry('a', { end: END })])).toBeNull();
    expect(await storedEntries()).toEqual([entry('a', { end: END })]);
  });
});

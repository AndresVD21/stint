import 'fake-indexeddb/auto'; // first: Dexie looks for IndexedDB when it loads
import {
  createId,
  defaultSettings,
  type Task,
  type TimeEntry,
} from '@tt/domain';
import { Dexie } from 'dexie';
import { firstValueFrom } from 'rxjs';
import type { AwayNotice } from '../activity/away-store';
import { DexieDatabase } from './dexie-database';

const NINE = '2026-01-15T09:00:00.000Z';
const TEN = '2026-01-15T10:00:00.000Z';
const ELEVEN = '2026-01-15T11:00:00.000Z';

function entry(id: string, more: Partial<TimeEntry> = {}): TimeEntry {
  return { id, start: NINE, end: null, billable: true, ...more };
}

describe('DexieDatabase', () => {
  let name: string;
  const connections: DexieDatabase[] = [];

  function connect(timezone = 'UTC'): DexieDatabase {
    const database = new DexieDatabase(name, timezone);
    connections.push(database);
    return database;
  }

  beforeEach(() => {
    name = `test-${createId()}`;
  });

  afterEach(async () => {
    connections.splice(0).forEach((database) => database.close());
    await Dexie.delete(name);
  });

  it('S6: two first launches at once create one settings row', async () => {
    const [first, second] = await Promise.all(
      [connect('Europe/Madrid'), connect('Asia/Tokyo')].map((database) =>
        firstValueFrom(database.watch(({ settings }) => settings.get())),
      ),
    );
    expect(first).toEqual(second);

    const raw = await new Dexie(name).open();
    expect(await raw.table('settings').toArray()).toEqual([
      { key: 'app', value: first },
    ]);
    raw.close();
  });

  it('a later launch keeps the saved settings', async () => {
    const saved = { ...defaultSettings('UTC'), idleThresholdMinutes: 20 };
    await connect().write(({ settings }) => settings.save(saved));
    expect(
      await connect('Asia/Tokyo').write(({ settings }) => settings.get()),
    ).toEqual(saved);
  });

  it('S2: a second running row fails and changes nothing', async () => {
    const database = connect();
    await database.write(({ entries }) => entries.save([entry('a')]));

    await expect(
      database.write(async ({ entries }) => {
        await entries.save([entry('c', { end: TEN })]);
        await entries.save([entry('b')]);
      }),
    ).rejects.toThrow();

    await database.write(async ({ entries }) => {
      expect(await entries.running()).toEqual(entry('a'));
      expect(await entries.get('b')).toBeUndefined();
      expect(await entries.get('c')).toBeUndefined();
    });
  });

  it('stays in the transaction after awaiting a function without a repository call', async () => {
    const database = connect();
    const nothing = async () => undefined;
    await expect(
      database.write(async ({ entries }) => {
        await nothing();
        await entries.save([entry('a')]);
        await nothing();
        await entries.save([entry('b', { end: TEN })]);
        throw new Error('undo');
      }),
    ).rejects.toThrow('undo');
    await database.write(async ({ entries }) => {
      expect(await entries.get('a')).toBeUndefined();
      expect(await entries.get('b')).toBeUndefined();
    });
  });

  it('saves entries in any order, and the last of two with the same id', async () => {
    const database = connect();
    const ended = entry('a', { end: TEN });
    await database.write(async ({ entries }) => {
      await entries.save([entry('a')]);
      await entries.save([entry('b'), entry('a'), ended]);
      expect(await entries.running()).toStrictEqual(entry('b'));
      expect(await entries.get('a')).toStrictEqual(ended);
    });
  });

  it('can run an ended entry again', async () => {
    const database = connect();
    await database.write(async ({ entries }) => {
      await entries.save([entry('a', { end: TEN })]);
      expect(await entries.running()).toBeNull();
      await entries.save([entry('a')]);
      expect(await entries.running()).toStrictEqual(entry('a'));
    });
  });

  it('endedAfter leaves out earlier, equal and running entries', async () => {
    const later = entry('later', { end: ELEVEN });
    const found = await connect().write(async ({ entries }) => {
      await entries.save([
        entry('equal', { end: TEN }),
        entry('running'),
        later,
      ]);
      return entries.endedAfter(TEN);
    });
    expect(found).toStrictEqual([later]);
  });

  it('lists general tasks together with the others', async () => {
    const task = (id: string, more: Partial<Task> = {}): Task => ({
      id,
      name: id,
      archived: false,
      createdAt: NINE,
      ...more,
    });
    const all = [task('t1'), task('t2', { projectId: 'p1' })];
    const found = await connect().write(async ({ tasks }) => {
      for (const one of all) await tasks.add(one);
      return tasks.all();
    });
    expect(found).toEqual(all);
  });

  it('keeps the away notice and the dismissed hints', async () => {
    const notice: AwayNotice = {
      entryId: 'a',
      action: 'ask',
      reason: 'sleep',
      stoppedAt: TEN,
      returnedAt: null,
    };
    await connect().write(async ({ state }) => {
      expect(await state.awayNotice()).toBeNull();
      expect(await state.dismissedHints()).toEqual([]);
      await state.saveAwayNotice(notice);
      await state.saveDismissedHints(['idle-prompt']);
    });
    await connect().write(async ({ state }) => {
      expect(await state.awayNotice()).toEqual(notice);
      expect(await state.dismissedHints()).toEqual(['idle-prompt']);
      await state.saveAwayNotice(null);
      expect(await state.awayNotice()).toBeNull();
    });
  });

  it('watch sees changes made by another connection', async () => {
    const seen: (string | undefined)[] = [];
    const subscription = connect()
      .watch(({ entries }) => entries.running())
      .subscribe((running) => seen.push(running?.id));
    await vi.waitFor(() => expect(seen).toEqual([undefined]));

    await connect().write(({ entries }) => entries.save([entry('a')]));
    await vi.waitFor(() => expect(seen).toEqual([undefined, 'a']));
    subscription.unsubscribe();
  });
});

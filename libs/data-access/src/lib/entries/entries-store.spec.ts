import { defaultSettings, type TimeEntry } from '@tt/domain';
import {
  setupTabs,
  seed,
  testProject,
  testTask,
  type TestTab,
} from '../testing/test-tabs';

function entry(
  id: string,
  start: string,
  end: string | null,
  more: Partial<TimeEntry> = {},
): TimeEntry {
  return { id, start, end, billable: true, ...more };
}

describe('EntriesStore', () => {
  const tabs = setupTabs('2026-01-15T12:00:00.000Z');

  const rows = (tab: TestTab) =>
    tab.entries.today().map((row) => [row.entry.id, row.seconds]);

  describe('today', () => {
    it('is empty at first', () => {
      const tab = tabs.open();
      expect(tab.entries.today()).toEqual([]);
      expect(tab.entries.todayTotal()).toBe(0);
    });

    it('says when an empty list is final', async () => {
      const tab = tabs.open();
      expect(tab.entries.loaded()).toBe(false);
      await vi.waitFor(() => expect(tab.entries.loaded()).toBe(true));
      expect(tab.entries.today()).toEqual([]);
    });

    it('lists what overlaps today, newest first, with the total', async () => {
      const tab = tabs.open();
      await tab.save(
        entry(
          'yesterday',
          '2026-01-14T10:00:00.000Z',
          '2026-01-14T11:00:00.000Z',
        ),
        entry(
          'to midnight',
          '2026-01-14T23:00:00.000Z',
          '2026-01-15T00:00:00.000Z',
        ),
        entry(
          'over midnight',
          '2026-01-14T23:30:00.000Z',
          '2026-01-15T00:20:00.000Z',
        ),
        entry(
          'morning',
          '2026-01-15T09:00:00.000Z',
          '2026-01-15T10:00:00.000Z',
        ),
        entry('running', '2026-01-15T11:59:00.000Z', null),
      );
      await vi.waitFor(() =>
        expect(rows(tab)).toEqual([
          ['running', 60],
          ['morning', 3600],
          ['over midnight', 1200],
        ]),
      );
      expect(tab.entries.todayTotal()).toBe(4860);
      tabs.clock.advance(1);
      expect(tab.entries.todayTotal()).toBe(4861);
    });

    it('puts the running entry first when starts are equal', async () => {
      const start = '2026-01-15T11:00:00.000Z';
      const tab = tabs.open();
      await tab.save(entry('a', start, start), entry('b', start, null));
      await vi.waitFor(() =>
        expect(rows(tab)).toEqual([
          ['b', 3600],
          ['a', 0],
        ]),
      );
    });

    it('changes day at local midnight', async () => {
      const tab = tabs.open();
      await tab.database.write(({ settings }) =>
        settings.save(defaultSettings('Europe/Madrid')),
      );
      await tab.save(
        entry('ended', '2026-01-15T09:00:00.000Z', '2026-01-15T10:00:00.000Z'),
        entry('running', '2026-01-15T22:00:00.000Z', null),
      );
      tabs.clock.advance(11 * 3600 - 1); // 22:59:59 UTC = 23:59:59 in Madrid
      await vi.waitFor(() =>
        expect(rows(tab)).toEqual([
          ['running', 3599],
          ['ended', 3600],
        ]),
      );
      tabs.clock.advance(1);
      expect(rows(tab)).toEqual([['running', 0]]);
      tabs.clock.advance(5);
      expect(rows(tab)).toEqual([['running', 5]]);
      // The new day's query still follows changes.
      await tab.save(
        entry(
          'running',
          '2026-01-15T22:00:00.000Z',
          '2026-01-15T23:00:03.000Z',
        ),
      );
      await vi.waitFor(() => expect(rows(tab)).toEqual([['running', 3]]));
    });

    it('adds the task and project', async () => {
      const project = testProject('p1');
      const inProject = testTask('t1', { projectId: 'p1' });
      const general = testTask('t2');
      await seed(tabs.name, {
        projects: [project],
        tasks: [inProject, general],
      });
      const tab = tabs.open();
      const start = (hour: string) => `2026-01-15T${hour}:00:00.000Z`;
      await tab.save(
        entry('a', start('09'), start('10'), { taskId: 't1', projectId: 'p1' }),
        entry('b', start('08'), start('09'), { taskId: 't2' }),
        entry('c', start('07'), start('08')),
        entry('d', start('06'), start('07'), { taskId: 'x', projectId: 'x' }),
      );
      await vi.waitFor(() => expect(tab.entries.today()).toHaveLength(4));
      const [a, b, c, d] = tab.entries.today();
      expect(a).toMatchObject({ project, task: inProject });
      expect(b.task).toEqual(general);
      expect(b).not.toHaveProperty('project');
      for (const row of [c, d]) {
        expect(row).not.toHaveProperty('task');
        expect(row).not.toHaveProperty('project');
      }
    });
  });

  describe('assign', () => {
    const START = '2026-01-15T09:00:00.000Z';
    const END = '2026-01-15T10:00:00.000Z';
    const stopped = entry('a', START, END, { rateCentsSnapshot: 5000 });

    beforeEach(() =>
      seed(tabs.name, {
        projects: [
          testProject('rated', { hourlyRateCents: 8000 }),
          testProject('free', { hourlyRateCents: 0 }),
          testProject('unrated'),
        ],
        tasks: [
          testTask('general'),
          ...['rated', 'free', 'unrated', 'deleted'].map((id) =>
            testTask(`in ${id}`, { projectId: id }),
          ),
        ],
      }),
    );

    it.each([
      ['rated', 8000],
      ['free', 0],
      ['unrated', 5000],
      ['deleted', 5000],
    ])('S9: a task in the project %s gives the rate %d', async (id, rate) => {
      const tab = tabs.open();
      await tab.save(stopped);
      await tab.entries.assign('a', `in ${id}`);
      expect(await tab.entry('a')).toEqual({
        ...stopped,
        taskId: `in ${id}`,
        projectId: id,
        rateCentsSnapshot: rate,
      });
    });

    it('S9: a general task keeps the saved rate', async () => {
      const tab = tabs.open();
      await tab.save(stopped);
      await tab.entries.assign('a', 'general');
      const saved = await tab.entry('a');
      expect(saved).toEqual({ ...stopped, taskId: 'general' });
      expect(saved).not.toHaveProperty('projectId');
    });

    it('a running entry keeps running and gets no rate yet', async () => {
      const tab = tabs.open();
      await tab.save(entry('a', START, null));
      await tab.entries.assign('a', 'in rated');
      const running = await tab.running();
      expect(running).toMatchObject({ id: 'a', projectId: 'rated' });
      expect(running).not.toHaveProperty('rateCentsSnapshot');
    });

    it('rejects a missing entry, a missing task and an assigned entry', async () => {
      const tab = tabs.open();
      const assigned = { ...stopped, taskId: 'general' };
      await tab.save(assigned);
      await expect(tab.entries.assign('x', 'general')).rejects.toThrow('x');
      await expect(tab.entries.assign('a', 'y')).rejects.toThrow('y');
      await expect(tab.entries.assign('a', 'in rated')).rejects.toThrow();
      expect(await tab.entry('a')).toEqual(assigned);
    });
  });
});

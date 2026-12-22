import type { TimeEntry } from '@tt/domain';
import { seed, setupTabs, testTask, type TestTab } from '../testing/test-tabs';
import type { AwayNotice } from './away-store';

const at = (time: string) => `2026-01-15T${time}.000Z`;

/** Stopped at 14:00 by a locked screen; the user came back at 14:47. */
const STOPPED: TimeEntry = {
  id: 'a',
  projectId: 'p1',
  taskId: 't1',
  note: 'Specs',
  start: at('13:00:00'),
  end: at('14:00:00'),
  billable: false,
  rateCentsSnapshot: 8000,
  lastActiveAt: at('14:00:00'),
  stopReason: 'locked',
};
const NOTICE: AwayNotice = {
  entryId: 'a',
  action: 'stop',
  reason: 'locked',
  stoppedAt: at('14:00:00'),
  returnedAt: at('14:47:00'),
};
const other = (id: string, start: string, end: string | null): TimeEntry => ({
  id,
  start: at(start),
  end: end && at(end),
  billable: true,
});

describe('AwayStore', () => {
  const tabs = setupTabs(at('14:47:00'));

  function saveNotice(tab: TestTab, notice: AwayNotice): Promise<void> {
    return tab.database.write(({ state }) => state.saveAwayNotice(notice));
  }

  /** A tab that shows the notice. */
  async function open(
    notice: Partial<AwayNotice> = {},
    ...others: TimeEntry[]
  ): Promise<TestTab> {
    const tab = tabs.open();
    await tab.save(STOPPED, ...others);
    await saveNotice(tab, { ...NOTICE, ...notice });
    await showsNotice(tab);
    return tab;
  }

  function showsNotice(tab: TestTab): Promise<void> {
    return vi.waitFor(() => expect(tab.away.notice()).not.toBeNull());
  }

  it('has no notice at first', async () => {
    const tab = tabs.open();
    expect(tab.away.notice()).toBeNull();
    expect(tab.away.keepableUntil()).toBeNull();
    await tab.away.keep();
    expect(await tab.running()).toBeNull();
  });

  describe('stoppedTask', () => {
    it('is the task of the stopped entry, also from another day', async () => {
      await seed(tabs.name, { tasks: [testTask('t1', { projectId: 'p1' })] });
      const tab = tabs.open();
      const start = '2026-01-10T13:00:00.000Z';
      const end = '2026-01-10T14:00:00.000Z';
      await tab.save({ ...STOPPED, start, end });
      await saveNotice(tab, { ...NOTICE, stoppedAt: end });
      await showsNotice(tab);
      expect(tab.away.stoppedTask()?.name).toBe('t1');
      await tab.away.dismiss();
      await vi.waitFor(() => expect(tab.away.stoppedTask()).toBeNull());
    });

    it('is null for an entry without a task', async () => {
      const tab = tabs.open();
      await tab.save({
        ...other('a', '13:00:00', '14:00:00'),
        stopReason: 'locked',
      });
      await saveNotice(tab, NOTICE);
      await showsNotice(tab);
      expect(tab.away.stoppedTask()).toBeNull();
    });
  });

  describe('keepableUntil', () => {
    it('is the time of return, or now while the user is not back', async () => {
      expect((await open()).away.keepableUntil()).toBe(at('14:47:00'));
      const tab = await open({ returnedAt: null });
      tabs.clock.advance(60);
      expect(tab.away.keepableUntil()).toBe(at('14:48:00'));
    });

    it('is null when an entry covers the stop, or the entry changed', async () => {
      const covered = await open({}, other('b', '13:59:00', '14:10:00'));
      expect(covered.away.keepableUntil()).toBeNull();
      await covered.save(
        { ...STOPPED, stopReason: 'manual' },
        other('b', '13:59:00', '13:59:30'),
      );
      const changed = tabs.open();
      await showsNotice(changed);
      expect(changed.away.keepableUntil()).toBeNull();
    });
  });

  describe('resume', () => {
    it('N2: starts a new entry with the same details and removes the notice', async () => {
      const tab = await open();
      await tab.away.resume();
      const running = await tab.running();
      expect(running).toEqual({
        id: expect.any(String),
        projectId: 'p1',
        taskId: 't1',
        note: 'Specs',
        billable: false,
        start: at('14:47:00'),
        end: null,
        lastActiveAt: at('14:47:00'),
      });
      expect(running?.id).not.toBe('a');
      expect(await tab.entry('a')).toEqual(STOPPED);
      expect(await tab.notice()).toBeNull();
    });

    it('leaves out what the entry did not have, like the project of a general task', async () => {
      const tab = await open();
      await tab.save({
        ...other('a', '13:00:00', '14:00:00'),
        taskId: 't1',
        stopReason: 'locked',
      });
      await tab.away.resume();
      const running = await tab.running();
      expect(running?.taskId).toBe('t1');
      expect(running).not.toHaveProperty('projectId');
      expect(running).not.toHaveProperty('note');
    });

    it('starts one entry when pressed twice or in two tabs', async () => {
      const first = await open();
      const second = tabs.open();
      await showsNotice(second);
      await Promise.all([
        first.away.resume(),
        first.away.resume(),
        second.away.resume(),
      ]);
      const ended = await first.database.write(({ entries }) =>
        entries.endedAfter(at('00:00:00')),
      );
      expect(ended).toEqual([STOPPED]);
      expect((await first.running())?.start).toBe(at('14:47:00'));
    });

    it('leaves a running entry alone', async () => {
      const tab = await open({}, other('b', '14:47:00', null));
      await tab.away.resume();
      expect(await tab.running()).toEqual(other('b', '14:47:00', null));
      expect(await tab.notice()).toBeNull();
    });
  });

  describe('keep', () => {
    it('N3: ends at the time of return, even two hours later', async () => {
      const tab = await open();
      tabs.clock.advance(7200);
      await tab.away.keep();
      expect(await tab.entry('a')).toEqual({
        ...STOPPED,
        end: at('14:47:00'),
        stopReason: 'manual',
      });
      expect(await tab.running()).toBeNull();
      expect(await tab.notice()).toBeNull();
    });

    it('N4: ends where a newer entry starts, which keeps running', async () => {
      const running = other('b', '14:20:00', null);
      const tab = await open({}, running);
      await tab.away.keep();
      expect((await tab.entry('a'))?.end).toBe(at('14:20:00'));
      expect(await tab.running()).toEqual(running);
    });

    it('counts nothing when the clock moved behind the stop', async () => {
      const tab = await open({ returnedAt: null });
      vi.spyOn(tabs.clock, 'read').mockReturnValue(at('12:00:00'));
      await tab.away.keep();
      expect(await tab.entry('a')).toEqual(STOPPED);
      expect(await tab.notice()).toBeNull();
    });

    it('does nothing if a newer notice replaced the one on screen', async () => {
      const tab = await open();
      const newer: AwayNotice = {
        ...NOTICE,
        entryId: 'b',
        stoppedAt: at('14:10:00'),
      };
      const ended: TimeEntry = {
        ...other('b', '14:05:00', '14:10:00'),
        stopReason: 'locked',
      };
      const replaced = tab.database.write(async ({ entries, state }) => {
        await entries.save([ended]);
        await state.saveAwayNotice(newer);
      });
      const kept = tab.away.keep(); // the screen still shows the old one
      await Promise.all([replaced, kept]);
      expect(await tab.entry('a')).toEqual(STOPPED);
      expect(await tab.entry('b')).toEqual(ended);
      expect(await tab.notice()).toEqual(newer);
    });

    it('keeps the notice when storage fails', async () => {
      const tab = await open();
      tab.database.error = new Error('disk full');
      await expect(tab.away.keep()).rejects.toThrow('disk full');
      expect(await tab.entry('a')).toEqual(STOPPED);
      expect(await tab.notice()).toEqual(NOTICE);
    });
  });

  describe('keepGoing', () => {
    const REOPENED = {
      id: 'a',
      projectId: 'p1',
      taskId: 't1',
      note: 'Specs',
      billable: false,
      start: at('13:00:00'),
      end: null,
    };

    it('N5: runs the same entry again', async () => {
      const tab = await open({ action: 'ask' });
      await vi.waitFor(() => expect(tab.away.canKeepGoing()).toBe(true));
      await tab.away.keepGoing();
      const running = await tab.running();
      expect(running).toEqual({ ...REOPENED, lastActiveAt: at('14:47:00') });
      expect(running).not.toHaveProperty('rateCentsSnapshot');
      expect(await tab.notice()).toBeNull();
    });

    it('N5: does what keep does if another tab started an entry', async () => {
      const running = other('b', '14:20:00', null);
      const tab = await open({ action: 'ask' }, running);
      await tab.away.keepGoing();
      expect((await tab.entry('a'))?.end).toBe(at('14:20:00'));
      expect(await tab.running()).toEqual(running);
    });

    it('does what keep does if an entry was started and stopped since', async () => {
      const tab = await open(
        { action: 'ask' },
        other('b', '14:20:00', '14:30:00'),
      );
      expect(tab.away.notice()).not.toBeNull();
      expect(tab.away.canKeepGoing()).toBe(false);
      await tab.away.keepGoing();
      expect((await tab.entry('a'))?.end).toBe(at('14:20:00'));
      expect(await tab.running()).toBeNull();
    });

    it('works when the clock moved behind the stop', async () => {
      const tab = await open({ action: 'ask', returnedAt: null });
      vi.spyOn(tabs.clock, 'read').mockReturnValue(at('13:30:00'));
      await tab.away.keepGoing();
      expect(await tab.running()).toEqual({
        ...REOPENED,
        lastActiveAt: at('13:30:00'),
      });
    });

    it("rejects without 'ask' and changes nothing", async () => {
      const tab = await open();
      await expect(tab.away.keepGoing()).rejects.toThrow('ask');
      expect(await tab.entry('a')).toEqual(STOPPED);
      expect(await tab.notice()).toEqual(NOTICE);
    });
  });

  it('dismiss leaves the entry as it was stopped', async () => {
    const tab = await open();
    await tab.away.dismiss();
    expect(await tab.entry('a')).toEqual(STOPPED);
    expect(await tab.notice()).toBeNull();
    await vi.waitFor(() => expect(tab.away.notice()).toBeNull());
  });

  it('N6: an unanswered question counts nothing after a restart', async () => {
    await open({ action: 'ask', returnedAt: null });
    tabs.clock.advance(3 * 3600);
    const reloaded = tabs.open();
    await vi.waitFor(() => expect(reloaded.runtime.ready()).toBe(true));
    await showsNotice(reloaded);
    expect(await reloaded.entry('a')).toEqual(STOPPED);
    expect(await reloaded.running()).toBeNull();
  });
});

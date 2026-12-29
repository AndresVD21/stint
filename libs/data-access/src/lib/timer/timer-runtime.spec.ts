import type { TimeEntry } from '@tt/domain';
import type { ActivityEvent } from '../activity/activity-monitor';
import { FakeClock } from '../testing/fake-clock';
import {
  setupTabs,
  seed,
  testProject,
  type TestTab,
} from '../testing/test-tabs';

const at = (time: string) => `2026-01-15T${time}.000Z`;

/** Running since 13:00, last heartbeat 14:00. The clock starts at 14:00 too. */
function entry(more: Partial<TimeEntry> = {}): TimeEntry {
  return {
    id: 'a',
    start: at('13:00:00'),
    end: null,
    billable: true,
    lastActiveAt: at('14:00:00'),
    ...more,
  };
}

const sleep = (lastTickAt: string, now: string): ActivityEvent => ({
  type: 'away',
  signal: { type: 'sleep', lastTickAt },
  at: now,
});
const locked = (now: string, userIdle = false): ActivityEvent => ({
  type: 'away',
  signal: { type: 'locked', userIdle },
  at: now,
});
const idle = (now: string): ActivityEvent => ({
  type: 'away',
  signal: { type: 'idle' },
  at: now,
});
const alive = (now: string): ActivityEvent => ({ type: 'alive', at: now });
const returned = (now: string): ActivityEvent => ({
  type: 'returned',
  at: now,
});

describe('TimerRuntime', () => {
  const tabs = setupTabs(at('14:00:00'));

  /** Moves the clock to `time`; backwards works too. */
  function setClock(time: string): void {
    const target = new FakeClock(at(time));
    vi.spyOn(tabs.clock, 'read').mockImplementation(() => target.read());
    tabs.clock.now.set(at(time));
  }

  async function start(tab: TestTab): Promise<TestTab> {
    await vi.waitFor(() => expect(tab.runtime.ready()).toBe(true));
    return tab;
  }

  /** A started tab that watches `running`. */
  async function openWatching(running = entry()): Promise<TestTab> {
    const tab = tabs.open();
    await tab.save(running);
    await start(tab);
    await vi.waitFor(() => expect(tab.monitor.watching).toEqual([10]));
    return tab;
  }

  describe('startup', () => {
    it('is ready with nothing running, and neither ticks nor watches', async () => {
      const tab = tabs.open();
      expect(tab.runtime.ready()).toBe(false);
      await start(tab);
      expect(tab.timer.calls[0]).toEqual({ method: 'sync', running: null });
      expect(tab.ticking).toBe(false);
      expect(tab.monitor.watching).toEqual([]);
      expect(tab.runtime.storageError()).toBe(false);
    });

    it('M6: 47 minutes without a heartbeat ends the entry there', async () => {
      const tab = tabs.open();
      await tab.save(entry());
      setClock('14:47:00');
      await start(tab);

      expect(await tab.entry('a')).toMatchObject({
        end: at('14:00:00'),
        stopReason: 'closed',
        rateCentsSnapshot: 0,
      });
      expect(await tab.notice()).toEqual({
        entryId: 'a',
        action: 'stop',
        reason: 'closed',
        stoppedAt: at('14:00:00'),
        returnedAt: at('14:47:00'),
      });
      expect(tab.timer.calls[0]).toEqual({ method: 'sync', running: null });
    });

    it('M6: 5 minutes without a heartbeat keeps it running', async () => {
      const tab = tabs.open();
      await tab.save(entry());
      setClock('14:05:00');
      await start(tab);

      const running = entry({ lastActiveAt: at('14:05:00') });
      expect(await tab.running()).toEqual(running);
      expect(await tab.notice()).toBeNull();
      expect(tab.timer.calls[0]).toEqual({ method: 'sync', running });
      await vi.waitFor(() => expect(tab.ticking).toBe(true));
    });

    it('a gap just below the threshold is not counted again by the first heartbeat', async () => {
      const tab = tabs.open();
      await tab.save(entry());
      setClock('14:09:45');
      await start(tab);
      await vi.waitFor(() => expect(tab.monitor.watching).toEqual([10]));
      setClock('14:10:15');
      tab.monitor.emit(alive(at('14:10:15')));
      expect((await tab.running())?.lastActiveAt).toBe(at('14:10:15'));
    });

    it('uses the rate of the project', async () => {
      await seed(tabs.name, {
        projects: [testProject('p1', { hourlyRateCents: 8000 })],
      });
      const tab = tabs.open();
      await tab.save(entry({ projectId: 'p1', taskId: 't1' }));
      setClock('14:47:00');
      await start(tab);
      expect((await tab.entry('a'))?.rateCentsSnapshot).toBe(8000);
    });

    it('two tabs opened at once end the entry once', async () => {
      const [first, second] = [tabs.open(), tabs.open()];
      await first.save(entry());
      setClock('14:47:00');
      await Promise.all([start(first), start(second)]);
      expect((await second.entry('a'))?.end).toBe(at('14:00:00'));
      expect((await second.notice())?.returnedAt).toBe(at('14:47:00'));
    });

    it('reports a storage failure, and never becomes ready', async () => {
      const tab = tabs.open();
      tab.database.error = new Error('no storage');
      await vi.waitFor(() => expect(tab.runtime.storageError()).toBe(true));
      expect(tab.runtime.ready()).toBe(false);
      expect(tab.errors).toEqual([tab.database.error]);
      expect(tab.timer.calls).toEqual([]);
      expect(tab.monitor.watching).toEqual([]);
    });
  });

  it('a database that cannot open sets storageError, and no store throws', async () => {
    const tab = tabs.open('Not/AZone');
    expect(tab.runtime.ready()).toBe(false);
    tab.entries.today();
    tab.projects.groups();
    tab.away.notice();
    tab.hints.dismissed();
    await vi.waitFor(() => expect(tab.runtime.storageError()).toBe(true));
    await expect(tab.projects.createGeneralTask('Admin')).rejects.toThrow();

    expect(tab.runtime.ready()).toBe(false);
    expect(tab.errors).toHaveLength(1);
    expect(tab.entries.today()).toEqual([]);
    expect(tab.projects.groups()).toEqual([]);
    expect(tab.away.notice()).toBeNull();
    expect(tab.hints.dismissed()).toBeUndefined();
    expect(tab.settings.settings()).toBeUndefined();
  });

  describe('following the stored state', () => {
    it('syncs, ticks and watches when another tab starts and stops', async () => {
      const [first, second] = [tabs.open(), tabs.open()];
      await start(first);
      await second.save(entry());
      await vi.waitFor(() => expect(first.monitor.watching).toEqual([10]));
      expect(first.ticking).toBe(true);
      expect(first.timer.calls.at(-1)).toEqual({
        method: 'sync',
        running: entry(),
      });

      await second.save(entry({ end: at('14:00:00') }));
      await vi.waitFor(() => expect(first.monitor.watching).toEqual([]));
      expect(first.ticking).toBe(false);
      expect(first.timer.calls.at(-1)).toEqual({
        method: 'sync',
        running: null,
      });
    });

    it('M8: a new threshold replaces the subscription', async () => {
      const tab = await openWatching();
      await tab.settings.updateIdle({ idleThresholdMinutes: 5 });
      await vi.waitFor(() => expect(tab.monitor.watching).toEqual([5]));
    });

    it('keeps watching after a stop until the user is back', async () => {
      const tab = await openWatching();
      tab.monitor.emit(locked(at('14:00:00')));
      await vi.waitFor(() => expect(tab.ticking).toBe(false));
      expect(tab.monitor.watching).toEqual([10]);
      tab.monitor.emit(returned(at('14:30:00')));
      await vi.waitFor(() => expect(tab.monitor.watching).toEqual([]));
    });

    it('stops watching when the tab closes', async () => {
      const tab = await openWatching();
      tab.close();
      expect(tab.monitor.watching).toEqual([]);
    });
  });

  describe('away', () => {
    it('M2: a 47-minute gap ends the entry at the last tick', async () => {
      const tab = await openWatching();
      setClock('14:47:10');
      tab.monitor.emit(sleep(at('14:00:10'), at('14:47:10')));
      expect(await tab.entry('a')).toMatchObject({
        end: at('14:00:10'),
        stopReason: 'sleep',
      });
      expect(await tab.notice()).toEqual({
        entryId: 'a',
        action: 'stop',
        reason: 'sleep',
        stoppedAt: at('14:00:10'),
        returnedAt: at('14:47:10'),
      });
    });

    it('waking counts as the return, not a click hours later', async () => {
      const tab = await openWatching();
      setClock('14:47:00');
      tab.monitor.emit(sleep(at('14:00:00'), at('14:47:00')));
      setClock('16:47:00');
      tab.monitor.emit(returned(at('16:47:00')));
      expect((await tab.notice())?.returnedAt).toBe(at('14:47:00'));
    });

    it('M2: a 9-minute gap changes nothing, nor does the heartbeat after it', async () => {
      const tab = await openWatching();
      setClock('14:09:50');
      tab.monitor.emit(sleep(at('14:00:29'), at('14:09:50')));
      expect(await tab.notice()).toBeNull();
      setClock('14:10:20');
      tab.monitor.emit(alive(at('14:10:20')));
      expect(await tab.running()).toEqual(
        entry({ lastActiveAt: at('14:10:20') }),
      );
    });

    it('M3: events that follow the gap change neither the entry nor the notice', async () => {
      const tab = await openWatching();
      setClock('14:47:00');
      tab.monitor.emit(sleep(at('14:00:00'), at('14:47:00')));
      tab.monitor.emit(locked(at('14:47:00')));
      tab.monitor.emit(idle(at('14:47:01')));
      tab.monitor.emit(alive(at('14:47:01')));
      tab.monitor.emit(sleep(at('14:00:00'), at('14:47:02')));
      expect(await tab.entry('a')).toMatchObject({
        end: at('14:00:00'),
        stopReason: 'sleep',
        lastActiveAt: at('14:00:00'),
      });
      expect((await tab.notice())?.reason).toBe('sleep');
    });

    it('M4: a gap in one tab changes nothing while another kept saving', async () => {
      const sleeping = await openWatching();
      const awake = await start(tabs.open());
      await vi.waitFor(() => expect(awake.monitor.watching).toEqual([10]));
      for (let minute = 1; minute < 47; minute++) {
        const now = `14:${String(minute).padStart(2, '0')}:30`;
        setClock(now);
        awake.monitor.emit(alive(at(now)));
      }
      await awake.running();
      setClock('14:47:00');
      sleeping.monitor.emit(sleep(at('14:00:00'), at('14:47:00')));
      expect((await sleeping.running())?.id).toBe('a');
      expect(await sleeping.notice()).toBeNull();
    });

    it('M5: idle ends the entry 10 minutes before the event', async () => {
      const tab = await openWatching();
      setClock('14:25:00');
      tab.monitor.emit(idle(at('14:25:00')));
      expect(await tab.entry('a')).toMatchObject({
        end: at('14:15:00'),
        stopReason: 'idle',
      });
    });

    it.each([
      [false, '14:25:00'],
      [true, '14:15:00'],
    ])('M5: locked with userIdle %s ends it at %s', async (userIdle, end) => {
      const tab = await openWatching();
      setClock('14:25:00');
      tab.monitor.emit(locked(at('14:25:00'), userIdle));
      expect(await tab.entry('a')).toMatchObject({
        end: at(end),
        stopReason: 'locked',
      });
    });

    it('S4: two tabs report the same stop: one ended entry, one notice', async () => {
      const first = await openWatching();
      const second = await start(tabs.open());
      await vi.waitFor(() => expect(second.monitor.watching).toEqual([10]));
      setClock('14:47:05');
      first.monitor.emit(sleep(at('14:00:01'), at('14:47:00')));
      second.monitor.emit(sleep(at('14:00:01'), at('14:47:05')));
      await Promise.all([first.running(), second.running()]);
      expect((await first.entry('a'))?.end).toBe(at('14:00:01'));
      expect(await first.notice()).toMatchObject({
        entryId: 'a',
        stoppedAt: at('14:00:01'),
      });
    });

    it('leaves an entry alone that started after the event', async () => {
      const tab = await openWatching();
      const next = entry({
        id: 'b',
        start: at('14:47:02'),
        lastActiveAt: at('14:47:02'),
      });
      await tab.save(entry({ end: at('14:47:02') }), next);
      setClock('14:47:30');
      tab.monitor.emit(locked(at('14:47:00')));
      tab.monitor.emit(idle(at('14:47:01')));
      tab.monitor.emit(sleep(at('14:00:00'), at('14:47:01')));
      // A slow tab notices the same gap later:
      tab.monitor.emit(sleep(at('14:00:00'), at('14:47:30')));
      expect(await tab.running()).toMatchObject({
        id: 'b',
        start: at('14:47:02'),
      });
      expect(await tab.notice()).toBeNull();
    });

    it('N1: in ask mode the entry is ended and saved with the notice too', async () => {
      const tab = await openWatching();
      await tab.settings.updateIdle({ idleAction: 'ask' });
      tab.monitor.emit(locked(at('14:00:00')));
      expect((await tab.entry('a'))?.end).toBe(at('14:00:00'));
      expect((await tab.notice())?.action).toBe('ask');

      const reloaded = tabs.open();
      await vi.waitFor(() => expect(reloaded.away.notice()?.entryId).toBe('a'));
    });

    it('replaces an unanswered notice with a newer one', async () => {
      const tab = await openWatching();
      tab.monitor.emit(locked(at('14:00:00')));
      setClock('15:00:00');
      await tab.save(
        entry({
          id: 'b',
          start: at('14:30:00'),
          lastActiveAt: at('15:00:00'),
        }),
      );
      tab.monitor.emit(locked(at('15:00:00')));
      expect(await tab.notice()).toMatchObject({
        entryId: 'b',
        stoppedAt: at('15:00:00'),
        returnedAt: null,
      });
    });

    it('uses the threshold the detector ran with, not a newer setting', async () => {
      const tab = await openWatching();
      setClock('14:25:00');
      const saved = tab.settings.updateIdle({ idleThresholdMinutes: 60 });
      tab.monitor.emit(idle(at('14:25:00')));
      await saved;
      expect((await tab.entry('a'))?.end).toBe(at('14:15:00'));
    });

    it('still stops when the clock was moved back before the start', async () => {
      const tab = await openWatching();
      setClock('12:30:00');
      tab.monitor.emit(locked(at('12:30:00')));
      expect((await tab.entry('a'))?.end).toBe(at('13:00:00'));
    });

    it('ignores a heartbeat from the future when it measures sleep', async () => {
      const tab = await openWatching(entry({ lastActiveAt: at('14:00:00') }));
      setClock('13:50:00'); // moved back by 10 minutes, then slept
      tab.monitor.emit(sleep(at('13:20:00'), at('13:50:00')));
      expect((await tab.entry('a'))?.end).toBe(at('13:20:00'));
    });

    it('tries again when the stop could not be saved', async () => {
      const tab = await openWatching();
      setClock('14:20:00');
      tab.database.error = new Error('disk full');
      tab.monitor.emit(locked(at('14:20:00')));
      await vi.waitFor(() => expect(tab.runtime.storageError()).toBe(true));
      expect((await tab.running())?.id).toBe('a');

      tab.database.error = null;
      setClock('14:20:30');
      tab.monitor.emit(alive(at('14:20:30')));
      expect((await tab.entry('a'))?.end).toBe(at('14:20:00'));
      await vi.waitFor(() => expect(tab.runtime.storageError()).toBe(false));
    });
  });

  describe('alive', () => {
    it('M1: heartbeats 60 s apart never stop a timer with a 2-minute threshold', async () => {
      const tab = await openWatching();
      await tab.settings.updateIdle({ idleThresholdMinutes: 2 });
      await vi.waitFor(() => expect(tab.monitor.watching).toEqual([2]));
      for (let minute = 1; minute <= 30; minute++) {
        const now = `14:${String(minute).padStart(2, '0')}:00`;
        setClock(now);
        tab.monitor.emit(alive(at(now)));
      }
      expect(await tab.running()).toEqual(
        entry({ lastActiveAt: at('14:30:00') }),
      );
    });

    it('S5: a late heartbeat never moves lastActiveAt back', async () => {
      const tab = await openWatching();
      setClock('14:01:00');
      tab.monitor.emit(alive(at('14:01:00')));
      tab.monitor.emit(alive(at('14:00:30')));
      expect((await tab.running())?.lastActiveAt).toBe(at('14:01:00'));
    });

    it('S5: a late heartbeat never changes an ended entry', async () => {
      const tab = await openWatching();
      const ended = entry({ end: at('14:00:00'), stopReason: 'manual' });
      await tab.save(ended);
      setClock('14:01:00');
      tab.monitor.emit(alive(at('14:01:00')));
      expect(await tab.entry('a')).toEqual(ended);
    });

    it('stops the entry when no tab saw the gap', async () => {
      const tab = await openWatching();
      setClock('14:47:00');
      tab.monitor.emit(alive(at('14:47:00')));
      expect(await tab.entry('a')).toMatchObject({
        end: at('14:00:00'),
        stopReason: 'sleep',
      });
    });

    it('replaces a heartbeat that lies in the future', async () => {
      const tab = await openWatching();
      setClock('13:30:00');
      tab.monitor.emit(alive(at('13:30:00')));
      expect((await tab.running())?.lastActiveAt).toBe(at('13:30:00'));
    });
  });

  describe('returned', () => {
    it('is saved once', async () => {
      const tab = await openWatching();
      tab.monitor.emit(locked(at('14:00:00')));
      tab.monitor.emit(returned(at('14:47:00')));
      tab.monitor.emit(returned(at('14:50:00')));
      expect((await tab.notice())?.returnedAt).toBe(at('14:47:00'));
    });

    it('is the opening of the app for a notice from before', async () => {
      const tab = await openWatching();
      tab.monitor.emit(locked(at('14:00:00')));
      expect((await tab.notice())?.returnedAt).toBeNull();
      setClock('14:47:00');
      const reopened = tabs.open();
      await start(reopened);
      expect((await reopened.notice())?.returnedAt).toBe(at('14:47:00'));
    });

    it('is ignored when it is older than the stop, or without a notice', async () => {
      const tab = await openWatching();
      tab.monitor.emit(returned(at('13:59:00')));
      expect(await tab.notice()).toBeNull();
      tab.monitor.emit(locked(at('14:00:00')));
      tab.monitor.emit(returned(at('13:59:00')));
      expect((await tab.notice())?.returnedAt).toBeNull();
    });
  });
});

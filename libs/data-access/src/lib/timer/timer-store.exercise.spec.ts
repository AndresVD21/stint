// HANDS-ON E2a: the tests for docs/exercises/E2a-timer-store.md. Don't change them.
// Run one criterion: pnpm exec nx run data-access:exercise -- -t A1
import { TestBed } from '@angular/core/testing';
import {
  defaultSettings,
  type IsoUtc,
  type Project,
  type TimeEntry,
} from '@tt/domain';
import { FakeClock } from '../testing/fake-clock';
import { FakeTimerGate } from '../testing/fake-timer-gate';
import { CLOCK } from '../time/clock';
import { TIMER_GATE } from './timer-gate';
import { TimerStore } from './timer-store';

const DEFAULT_RATE = 5000;
const PROJECT_RATE = 8000;
const NINE = '2026-01-15T09:00:00.000Z';

const website: Project = {
  id: 'website',
  name: 'Website',
  color: 'blue',
  hourlyRateCents: PROJECT_RATE,
  currency: 'USD',
  archived: false,
  createdAt: NINE,
};
const homepage = { projectId: 'website', taskId: 'homepage' };
const admin = { taskId: 'admin' };

/** 09:00:00 plus this many seconds. */
function at(seconds: number): IsoUtc {
  return new Date(Date.parse(NINE) + seconds * 1000).toISOString();
}

/** A running entry that this store did not start itself. */
function runningEntry(id: string, more: Partial<TimeEntry> = {}): TimeEntry {
  return { id, start: NINE, end: null, billable: true, ...more };
}

/** It is 09:00:00, nothing runs, and the default rate is 5000 cents. */
function setup() {
  const clock = new FakeClock(NINE);
  const gate = new FakeTimerGate({
    settings: { ...defaultSettings('UTC'), defaultRateCents: DEFAULT_RATE },
  });
  TestBed.configureTestingModule({
    providers: [
      { provide: CLOCK, useValue: clock },
      { provide: TIMER_GATE, useValue: gate },
    ],
  });
  return { clock, gate, store: TestBed.inject(TimerStore) };
}

/** Every entry saved so far, in all calls together. */
function allSaved(gate: FakeTimerGate): readonly TimeEntry[] {
  return gate.saves.flat();
}

/** The entries saved by the latest `change` call. */
function lastSave(gate: FakeTimerGate): readonly TimeEntry[] {
  return gate.saves.at(-1) ?? [];
}

describe('TimerStore (E2a)', () => {
  describe('A1: before anything happens', () => {
    it('A1: running() is null and elapsed() is 0', () => {
      const { store } = setup();
      expect(store.running()).toBeNull();
      expect(store.elapsed()).toBe(0);
    });

    it.each(['running', 'elapsed'] as const)(
      'A1: %s cannot be set from outside',
      (name) => {
        const { store } = setup();
        expect(
          'set' in store[name],
          `store.${name} has a set() method, so any component could change it. The type hides set(), but it is still there when the app runs`,
        ).toBe(false);
      },
    );
  });

  describe('A2: start() with nothing running', () => {
    it('A2: saves one entry, without task or project, that is still running', async () => {
      const { gate, store } = setup();
      await store.start();

      expect(allSaved(gate), 'start() should save one entry').toHaveLength(1);
      const [saved] = allSaved(gate);
      expect(saved.end, 'a running entry has end: null').toBeNull();
      expect(saved.taskId).toBeUndefined();
      expect(saved.projectId).toBeUndefined();
    });

    it("A2: the entry starts at the clock's exact time, not at its last tick", async () => {
      const { clock, gate, store } = setup();
      clock.advanceWithoutTick(40); // it is 09:00:40, but the last tick was at 09:00:00
      await store.start();

      expect(
        allSaved(gate)[0]?.start,
        'Clock has two ways to tell the time; see the comments in time/clock.ts',
      ).toBe(at(40));
    });

    it('A2: running() is the saved entry', async () => {
      const { gate, store } = setup();
      await store.start();

      expect(
        store.running(),
        'running() is still null after `await store.start()`',
      ).not.toBeNull();
      expect(store.running()).toEqual(allSaved(gate)[0]);
    });

    it('A2: start(next) saves the chosen task, project and note', async () => {
      const { gate, store } = setup();
      await store.start({ ...homepage, note: 'Header' });
      expect(allSaved(gate)[0]).toMatchObject({ ...homepage, note: 'Header' });
    });
  });

  describe('A3: elapsed()', () => {
    it("A3: follows the clock's ticks", () => {
      const { clock, store } = setup();
      store.sync(runningEntry('a'));
      expect(store.elapsed()).toBe(0);

      clock.advance(1);
      expect(
        store.elapsed(),
        'the clock ticked once, so one second has passed',
      ).toBe(1);

      clock.advance(2526);
      expect(store.elapsed(), '09:00:00 to 09:42:07 is 2527 seconds').toBe(
        2527,
      );
    });

    it('A3: is always a whole number of seconds', () => {
      const { clock, store } = setup();
      store.sync(runningEntry('a'));
      clock.now.set('2026-01-15T09:00:01.900Z');
      expect(store.elapsed(), '1.9 seconds have passed: show 1').toBe(1);
    });

    it('A3: is 0, not negative, when the entry started after the last tick', () => {
      const { store } = setup();
      store.sync(runningEntry('a', { start: at(30) }));
      expect(store.elapsed()).toBe(0);
    });
  });

  describe('A4: start(next) while an entry runs', () => {
    it('A4: saves the ended entry and the new one in a single change call', async () => {
      const { clock, gate, store } = setup();
      await store.start(admin);
      const first = store.running();
      const callsBefore = gate.saves.length;
      clock.advance(600);
      await store.start(homepage);

      expect(
        gate.saves.length - callsBefore,
        'use one change() call: with two, a crash in between would leave only half of the work saved',
      ).toBe(1);
      expect(
        lastSave(gate),
        'expected two entries in that call: the ended one and the new one',
      ).toHaveLength(2);

      const ended = lastSave(gate).find((entry) => entry.id === first?.id);
      expect(ended, 'the entry that was running was not saved').toMatchObject({
        ...admin,
        start: NINE,
        end: at(600),
        stopReason: 'switch',
      });
      const started = lastSave(gate).find((entry) => entry.id !== first?.id);
      expect(started, 'the new entry was not saved').toMatchObject({
        ...homepage,
        start: at(600),
        end: null,
      });
    });

    it('A4: running() is the new entry, and elapsed() begins again at 0', async () => {
      const { clock, store } = setup();
      await store.start(admin);
      const first = store.running();
      clock.advance(600);
      await store.start(homepage);

      expect(store.running()).toMatchObject(homepage);
      expect(store.running()?.id, 'every entry needs its own id').not.toBe(
        first?.id,
      );
      expect(store.elapsed()).toBe(0);
    });

    it("A4: the ended entry keeps its project's rate", async () => {
      const { gate, store } = setup();
      await store.start(homepage);
      gate.setState({ runningProject: website });
      await store.start(admin);

      const ended = lastSave(gate).find((entry) => entry.end !== null);
      expect(
        ended?.rateCentsSnapshot,
        `Website bills ${PROJECT_RATE}; ${DEFAULT_RATE} is the default rate. The project arrives with the stored state`,
      ).toBe(PROJECT_RATE);
    });
  });

  describe('A5: stop()', () => {
    it("A5: saves the entry, ended at the clock's exact time, with 'manual'", async () => {
      const { clock, gate, store } = setup();
      await store.start(admin);
      const id = store.running()?.id;
      clock.advance(600);
      clock.advanceWithoutTick(7);
      await store.stop();

      expect(lastSave(gate)).toHaveLength(1);
      expect(lastSave(gate)[0]).toMatchObject({
        id,
        ...admin,
        start: NINE,
        end: at(607),
        stopReason: 'manual',
      });
    });

    it('A5: running() is null and elapsed() is 0 afterwards', async () => {
      const { clock, store } = setup();
      await store.start();
      clock.advance(600);
      await store.stop();

      expect(store.running()).toBeNull();
      expect(store.elapsed()).toBe(0);
    });

    it('A5: without a project, the saved rate is the default rate', async () => {
      const { gate, store } = setup();
      await store.start(admin);
      await store.stop();
      expect(lastSave(gate)[0]?.rateCentsSnapshot).toBe(DEFAULT_RATE);
    });

    it("A5: with a project, the saved rate is the project's", async () => {
      const { gate, store } = setup();
      await store.start(homepage);
      gate.setState({ runningProject: website });
      await store.stop();
      expect(
        lastSave(gate)[0]?.rateCentsSnapshot,
        `Website bills ${PROJECT_RATE}; ${DEFAULT_RATE} is the default rate. The project arrives with the stored state`,
      ).toBe(PROJECT_RATE);
    });

    it('A5: with nothing running it saves nothing and does not fail', async () => {
      const { gate, store } = setup();
      await store.stop();
      expect(allSaved(gate)).toEqual([]);
      expect(store.running()).toBeNull();
    });
  });

  describe('A6: switch(next)', () => {
    it('A6: while an entry runs, does what start(next) does', async () => {
      const { clock, gate, store } = setup();
      await store.start(admin);
      const callsBefore = gate.saves.length;
      clock.advance(600);
      await store.switch(homepage);

      expect(gate.saves.length - callsBefore, 'use one change() call').toBe(1);
      expect(lastSave(gate)).toHaveLength(2);
      expect(lastSave(gate).find((entry) => entry.end !== null)).toMatchObject({
        ...admin,
        end: at(600),
        stopReason: 'switch',
      });
      expect(store.running()).toMatchObject({ ...homepage, start: at(600) });
    });

    it('A6: with nothing running it saves nothing', async () => {
      const { gate, store } = setup();
      await store.switch(homepage);
      expect(
        allSaved(gate),
        'switch() must not start a timer that was stopped',
      ).toEqual([]);
      expect(store.running()).toBeNull();
    });
  });

  describe('A7: another tab changed the timer, and this one has not heard yet', () => {
    it("A7: start() ends the other tab's entry", async () => {
      const { clock, gate, store } = setup();
      gate.setState({ running: runningEntry('other-tab', admin) });
      clock.advance(600);
      expect(store.running(), 'this tab still thinks nothing runs').toBeNull();
      await store.start(homepage);

      expect(
        lastSave(gate).find((entry) => entry.id === 'other-tab'),
        "decide() gets the stored state: 'other-tab' runs there",
      ).toMatchObject({ end: at(600), stopReason: 'switch' });
      expect(store.running()).toMatchObject(homepage);
    });

    it('A7: stop() ends the stored entry, not the one on this screen', async () => {
      const { gate, store } = setup();
      store.sync(runningEntry('on-screen'));
      gate.setState({ running: runningEntry('stored') });
      await store.stop();

      expect(
        allSaved(gate).map((entry) => entry.id),
        "decide() gets the stored state: 'stored' runs there",
      ).toEqual(['stored']);
      expect(store.running()).toBeNull();
    });

    it('A7: stop() saves nothing if the other tab already stopped it', async () => {
      const { gate, store } = setup();
      await store.start();
      gate.setState({ running: null });
      const savedBefore = allSaved(gate).length;
      await store.stop();

      expect(
        allSaved(gate).length - savedBefore,
        'nothing runs in the stored state, so there is nothing to end',
      ).toBe(0);
      expect(store.running(), 'the screen should catch up').toBeNull();
    });

    it('A7: switch() starts nothing if the other tab already stopped it', async () => {
      const { gate, store } = setup();
      await store.start(admin);
      gate.setState({ running: null });
      const savedBefore = allSaved(gate).length;
      await store.switch(homepage);

      expect(
        allSaved(gate).length - savedBefore,
        'nothing runs in the stored state, so there is nothing to switch from',
      ).toBe(0);
      expect(store.running(), 'the screen should catch up').toBeNull();
    });

    it('A7: switch() works if only the other tab knows that an entry runs', async () => {
      const { gate, store } = setup();
      gate.setState({ running: runningEntry('other-tab') });
      await store.switch(homepage);

      expect(
        lastSave(gate),
        "decide() gets the stored state: 'other-tab' runs there",
      ).toHaveLength(2);
      expect(store.running()).toMatchObject(homepage);
    });
  });

  describe('A8: the save fails', () => {
    const diskFull = new Error('disk full');
    const swallowed =
      'the caller must get the error, so it can tell the user that nothing was saved';

    it('A8: start() rejects, and still nothing runs', async () => {
      const { gate, store } = setup();
      gate.failNext(diskFull);

      await expect(store.start(), swallowed).rejects.toThrow('disk full');
      expect(
        store.running(),
        'the screen shows an entry that was never saved',
      ).toBeNull();
      expect(store.elapsed()).toBe(0);
    });

    it.each([
      ['start(next)', (store: TimerStore) => store.start(homepage)],
      ['stop()', (store: TimerStore) => store.stop()],
      ['switch(next)', (store: TimerStore) => store.switch(homepage)],
    ])(
      'A8: %s rejects, and the entry keeps running',
      async (_name, command) => {
        const { clock, gate, store } = setup();
        await store.start(admin);
        const before = store.running();
        clock.advance(600);
        gate.failNext(diskFull);

        await expect(command(store), swallowed).rejects.toThrow('disk full');
        expect(
          store.running(),
          'nothing was saved, so running() must not change',
        ).toEqual(before);
        expect(store.elapsed()).toBe(600);
      },
    );
  });

  describe('A9: sync()', () => {
    it('A9: sync(entry) updates running() and elapsed() without saving', () => {
      const { clock, gate, store } = setup();
      clock.advance(300);
      const entry = runningEntry('from-storage');
      store.sync(entry);

      expect(store.running()).toEqual(entry);
      expect(store.elapsed(), '09:00:00 to 09:05:00').toBe(300);
      expect(gate.saves, 'this entry is already stored').toEqual([]);
    });

    it('A9: sync(null) clears running() and elapsed() without saving', () => {
      const { clock, gate, store } = setup();
      store.sync(runningEntry('from-storage'));
      clock.advance(300);
      store.sync(null);

      expect(store.running()).toBeNull();
      expect(store.elapsed()).toBe(0);
      expect(gate.saves).toEqual([]);
    });
  });
});

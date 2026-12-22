import { defaultSettings, type Project, type TimeEntry } from '@tt/domain';
import type { ActivityEvent } from '../activity/activity-monitor';
import { PendingTimer } from '../timer/pending-timer';
import type { TimerState } from '../timer/timer-gate';
import { FakeActivityMonitor } from './fake-activity-monitor';
import { FakeClock } from './fake-clock';
import { FakeTimer } from './fake-timer';
import { FakeTimerGate } from './fake-timer-gate';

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

describe('FakeClock', () => {
  it('starts now() and read() at the given time', () => {
    const clock = new FakeClock(START);
    expect(clock.now()).toBe(START);
    expect(clock.read()).toBe(START);
  });

  it('advance moves both, advanceWithoutTick only read()', () => {
    const clock = new FakeClock(START);
    clock.advance(60);
    expect(clock.now()).toBe('2026-01-15T09:01:00.000Z');
    clock.advanceWithoutTick(5);
    expect(clock.now()).toBe('2026-01-15T09:01:00.000Z');
    expect(clock.read()).toBe('2026-01-15T09:01:05.000Z');
    clock.advance(1);
    expect(clock.now()).toBe('2026-01-15T09:01:06.000Z');
  });

  it.each(['today', '2026-01-15T09:00:00', ''])(
    'rejects the start %j',
    (start) => {
      expect(() => new FakeClock(start)).toThrow(RangeError);
    },
  );

  it.each([-1, 0.5, Number.NaN])('rejects advancing by %d', (seconds) => {
    expect(() => new FakeClock(START).advance(seconds)).toThrow(RangeError);
  });
});

describe('FakeTimer', () => {
  it('records calls in order and changes no signal', async () => {
    const timer = new FakeTimer();
    await timer.start();
    await timer.start({ taskId: 't1' });
    await timer.switch({ taskId: 't2' });
    await timer.stop();
    timer.sync(entry('e1'));

    expect(timer.calls).toStrictEqual([
      { method: 'start' },
      { method: 'start', next: { taskId: 't1' } },
      { method: 'switch', next: { taskId: 't2' } },
      { method: 'stop' },
      { method: 'sync', running: entry('e1') },
    ]);
    expect(timer.running()).toBeNull();
    expect(timer.elapsed()).toBe(0);
  });
});

describe('FakeTimerGate', () => {
  /** Calls `change` without saving, to see the stored state. */
  async function stateOf(gate: FakeTimerGate): Promise<TimerState> {
    let seen: TimerState | undefined;
    await gate.change((state) => {
      seen = state;
      return [];
    });
    if (!seen) throw new Error('decide was not called');
    return seen;
  }

  it('starts with nothing running and the default settings', async () => {
    expect(await stateOf(new FakeTimerGate())).toStrictEqual({
      running: null,
      settings: defaultSettings('UTC'),
    });
  });

  it('saves what decide returns and resolves to the running entry', async () => {
    const gate = new FakeTimerGate({ running: entry('old') });
    const ended = entry('old', { end: END });
    const result = await gate.change(() => [entry('new'), ended]);

    expect(result).toEqual(entry('new'));
    expect(gate.saves).toEqual([[entry('new'), ended]]);
    expect((await stateOf(gate)).running).toEqual(entry('new'));
  });

  it('counts an empty change as a save without entries', async () => {
    const gate = new FakeTimerGate({ running: entry('a') });
    expect(await gate.change(() => [])).toEqual(entry('a'));
    expect(gate.saves).toEqual([[]]);
  });

  it('rejects a second running entry and saves nothing', async () => {
    const gate = new FakeTimerGate({ running: entry('a') });
    await expect(gate.change(() => [entry('b')])).rejects.toThrow(
      "only one entry can run, but these would: 'a', 'b'",
    );
    expect(gate.saves).toEqual([]);
    expect((await stateOf(gate)).running).toEqual(entry('a'));
  });

  it('rejects when decide throws or is async', async () => {
    const gate = new FakeTimerGate();
    await expect(
      gate.change(() => {
        throw new Error('no');
      }),
    ).rejects.toThrow('no');
    const asyncDecide = (async () => []) as unknown as () => TimeEntry[];
    await expect(gate.change(asyncDecide)).rejects.toThrow('must not be async');
    expect(gate.saves).toEqual([]);
  });

  it('failNext fails one change only', async () => {
    const gate = new FakeTimerGate();
    gate.failNext(new Error('disk full'));
    await expect(gate.change(() => [entry('a')])).rejects.toThrow('disk full');
    expect(gate.saves).toEqual([]);
    expect(await gate.change(() => [entry('a')])).toEqual(entry('a'));
  });

  it('keeps runningProject only while the running entry is in it', async () => {
    const inProject = entry('a', { projectId: 'p1' });
    const gate = new FakeTimerGate({
      running: inProject,
      runningProject: project,
    });
    expect((await stateOf(gate)).runningProject).toEqual(project);

    await gate.change(() => [{ ...inProject, end: END }, entry('b')]);
    expect(await stateOf(gate)).not.toHaveProperty('runningProject');
  });

  it('setState changes only what is given', async () => {
    const settings = { ...defaultSettings('UTC'), defaultRateCents: 100 };
    const gate = new FakeTimerGate({ settings });
    gate.setState({ running: entry('a') });
    expect(await stateOf(gate)).toEqual({ running: entry('a'), settings });
    gate.setState({ running: null });
    expect((await stateOf(gate)).running).toBeNull();
  });

  it('setState refuses states that storage could not have', () => {
    const gate = new FakeTimerGate();
    expect(() => gate.setState({ running: entry('a', { end: END }) })).toThrow(
      "entry 'a' can't be the running one",
    );
    expect(() => gate.setState({ runningProject: project })).toThrow(
      'nothing is running',
    );
  });
});

describe('FakeActivityMonitor', () => {
  it('sends events to current subscribers only', () => {
    const monitor = new FakeActivityMonitor();
    const event: ActivityEvent = { type: 'alive', at: START };
    const seen: string[] = [];
    const first = monitor.watch(10).subscribe(() => seen.push('first'));
    monitor.watch(5).subscribe(() => seen.push('second'));
    expect(monitor.watching).toEqual([10, 5]);

    monitor.emit(event);
    first.unsubscribe();
    monitor.emit(event);

    expect(seen).toEqual(['first', 'second', 'second']);
    expect(monitor.watching).toEqual([5]);
  });

  it('counts permission requests and leaves the capability to the test', async () => {
    const monitor = new FakeActivityMonitor();
    expect(monitor.capability()).toBe('granted');
    monitor.capability.set('prompt');
    await monitor.requestPermission();
    expect(monitor.permissionRequests).toBe(1);
    expect(monitor.capability()).toBe('prompt');
  });
});

describe('PendingTimer', () => {
  it('never runs and rejects every command', async () => {
    const timer = new PendingTimer();
    timer.sync();
    expect(timer.running()).toBeNull();
    expect(timer.elapsed()).toBe(0);
    await expect(timer.start()).rejects.toThrow('E2a');
    await expect(timer.stop()).rejects.toThrow('E2a');
    await expect(timer.switch()).rejects.toThrow('E2a');
  });
});

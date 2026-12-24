import type { TimeEntry } from '../models/time-entry';
import { startTimer, stopEntry } from './timer';

const SETTINGS = { defaultRateCents: 5000, currency: 'EUR' };
const PROJECT = { id: 'p1', hourlyRateCents: 8000, currency: 'EUR' };

const RUNNING: TimeEntry = {
  id: 'e1',
  projectId: 'p1',
  taskId: 't1',
  start: '2026-12-16T09:00:00.000Z',
  end: null,
  billable: true,
  lastActiveAt: '2026-12-16T09:30:00.000Z',
};

describe('stopEntry', () => {
  it('sets end, stopReason and the rate snapshot from the project', () => {
    expect(
      stopEntry(RUNNING, '2026-12-16T10:00:00.000Z', 'manual', {
        settings: SETTINGS,
        project: PROJECT,
      }),
    ).toEqual({
      ...RUNNING,
      end: '2026-12-16T10:00:00.000Z',
      stopReason: 'manual',
      rateCentsSnapshot: 8000,
    });
  });

  it('snapshots the default rate without a project', () => {
    const unassigned: TimeEntry = {
      id: 'e2',
      start: '2026-12-16T09:00:00.000Z',
      end: null,
      billable: true,
    };
    expect(
      stopEntry(unassigned, '2026-12-16T10:00:00.000Z', 'manual', {
        settings: SETTINGS,
      }).rateCentsSnapshot,
    ).toBe(5000);
  });

  it('snapshots the default rate when the project has none', () => {
    expect(
      stopEntry(RUNNING, '2026-12-16T10:00:00.000Z', 'manual', {
        settings: SETTINGS,
        project: { id: 'p1', currency: 'EUR' },
      }).rateCentsSnapshot,
    ).toBe(5000);
  });

  it('snapshots a project rate of 0', () => {
    expect(
      stopEntry(RUNNING, '2026-12-16T10:00:00.000Z', 'manual', {
        settings: SETTINGS,
        project: { ...PROJECT, hourlyRateCents: 0 },
      }).rateCentsSnapshot,
    ).toBe(0);
  });

  it('truncates end to whole seconds in UTC', () => {
    expect(
      stopEntry(RUNNING, '2026-12-16T11:00:00.999+01:00', 'manual', {
        settings: SETTINGS,
        project: PROJECT,
      }).end,
    ).toBe('2026-12-16T10:00:00.000Z');
  });

  it('clamps end to start', () => {
    const stopped = stopEntry(RUNNING, '2026-12-16T08:00:00.000Z', 'manual', {
      settings: SETTINGS,
      project: PROJECT,
    });
    expect(stopped.end).toBe(RUNNING.start);
  });

  it('allows a zero-length entry', () => {
    expect(
      stopEntry(RUNNING, RUNNING.start, 'manual', {
        settings: SETTINGS,
        project: PROJECT,
      }).end,
    ).toBe(RUNNING.start);
  });

  it('does not mutate the entry', () => {
    const entry = Object.freeze({ ...RUNNING });
    stopEntry(entry, '2026-12-16T10:00:00.000Z', 'manual', {
      settings: SETTINGS,
      project: PROJECT,
    });
    expect(entry.end).toBeNull();
  });

  it('throws Error on an entry that has already ended', () => {
    const ended = { ...RUNNING, end: '2026-12-16T10:00:00.000Z' };
    expect(() =>
      stopEntry(ended, '2026-12-16T11:00:00.000Z', 'manual', {
        settings: SETTINGS,
        project: PROJECT,
      }),
    ).toThrow(/not running/);
  });

  it('throws Error when the project is not the entry project', () => {
    expect(() =>
      stopEntry(RUNNING, '2026-12-16T10:00:00.000Z', 'manual', {
        settings: SETTINGS,
        project: { ...PROJECT, id: 'other' },
      }),
    ).toThrow(/project/);
    const unassigned: TimeEntry = { ...RUNNING, projectId: undefined };
    expect(() =>
      stopEntry(unassigned, '2026-12-16T10:00:00.000Z', 'manual', {
        settings: SETTINGS,
        project: PROJECT,
      }),
    ).toThrow(/project/);
  });

  it('throws RangeError for an invalid end', () => {
    expect(() =>
      stopEntry(RUNNING, 'later', 'manual', { settings: SETTINGS }),
    ).toThrow(RangeError);
  });
});

describe('startTimer', () => {
  const NOW = '2026-12-16T12:00:00.000Z';

  it('starts a new entry when nothing is running', () => {
    expect(
      startTimer(null, { projectId: 'p2', taskId: 't2', note: 'Specs' }, NOW, {
        id: 'e9',
        settings: SETTINGS,
      }),
    ).toEqual({
      stopped: null,
      started: {
        id: 'e9',
        projectId: 'p2',
        taskId: 't2',
        note: 'Specs',
        start: NOW,
        end: null,
        lastActiveAt: NOW,
        billable: true,
      },
    });
  });

  it('starts an unassigned entry without optional keys', () => {
    const { started } = startTimer(null, {}, NOW, {
      id: 'e9',
      settings: SETTINGS,
    });
    expect(started).toEqual({
      id: 'e9',
      start: NOW,
      end: null,
      lastActiveAt: NOW,
      billable: true,
    });
    expect('stopReason' in started).toBe(false);
    expect('rateCentsSnapshot' in started).toBe(false);
  });

  it('keeps billable: false when asked', () => {
    expect(
      startTimer(null, { billable: false }, NOW, {
        id: 'e9',
        settings: SETTINGS,
      }).started.billable,
    ).toBe(false);
  });

  it('truncates now to whole seconds', () => {
    const { started } = startTimer(null, {}, '2026-12-16T12:00:00.640Z', {
      id: 'e9',
      settings: SETTINGS,
    });
    expect(started.start).toBe(NOW);
    expect(started.lastActiveAt).toBe(NOW);
  });

  it('stops the running entry with reason switch and its project rate', () => {
    const { stopped, started } = startTimer(RUNNING, { projectId: 'p2' }, NOW, {
      id: 'e9',
      settings: SETTINGS,
      runningProject: PROJECT,
    });
    expect(stopped).toEqual({
      ...RUNNING,
      end: NOW,
      stopReason: 'switch',
      rateCentsSnapshot: 8000,
    });
    expect(started.start).toBe(stopped?.end);
    expect(started.projectId).toBe('p2');
  });

  it('snapshots the default rate when the running project is not given', () => {
    const { stopped } = startTimer(RUNNING, {}, NOW, {
      id: 'e9',
      settings: SETTINGS,
    });
    expect(stopped?.rateCentsSnapshot).toBe(5000);
  });

  it('still stops and starts when the same task is already running', () => {
    const { stopped, started } = startTimer(
      RUNNING,
      { projectId: 'p1', taskId: 't1' },
      NOW,
      { id: 'e9', settings: SETTINGS, runningProject: PROJECT },
    );
    expect(stopped?.id).toBe('e1');
    expect(stopped?.end).toBe(NOW);
    expect(started.id).toBe('e9');
    expect(started.taskId).toBe('t1');
    expect(started.end).toBeNull();
  });

  it('leaves exactly one running entry', () => {
    const { stopped, started } = startTimer(RUNNING, {}, NOW, {
      id: 'e9',
      settings: SETTINGS,
      runningProject: PROJECT,
    });
    expect([stopped, started].filter((e) => e?.end === null)).toEqual([
      started,
    ]);
  });

  it('starts a general task without a projectId key and stops it at the default rate', () => {
    const { started } = startTimer(null, { taskId: 't1' }, NOW, {
      id: 'e9',
      settings: SETTINGS,
    });
    expect(started).toStrictEqual({
      id: 'e9',
      taskId: 't1',
      start: NOW,
      end: null,
      lastActiveAt: NOW,
      billable: true,
    });
    expect('projectId' in started).toBe(false);
    expect(
      stopEntry(started, '2026-12-16T13:00:00.000Z', 'manual', {
        settings: SETTINGS,
      }).rateCentsSnapshot,
    ).toBe(5000);
  });

  it('switches from a project task to a general task', () => {
    const { stopped, started } = startTimer(RUNNING, { taskId: 't2' }, NOW, {
      id: 'e9',
      settings: SETTINGS,
      runningProject: PROJECT,
    });
    expect(stopped?.rateCentsSnapshot).toBe(8000);
    expect(started.taskId).toBe('t2');
    expect('projectId' in started).toBe(false);
  });

  it('ends the old entry at its own start when now is before it (clock moved back)', () => {
    const earlier = '2026-12-16T08:00:00.000Z';
    const { stopped, started } = startTimer(RUNNING, {}, earlier, {
      id: 'e9',
      settings: SETTINGS,
      runningProject: PROJECT,
    });
    expect(stopped).toEqual({
      ...RUNNING,
      end: RUNNING.start,
      stopReason: 'switch',
      rateCentsSnapshot: 8000,
    });
    expect(started.start).toBe(earlier);
    expect(started.lastActiveAt).toBe(earlier);
    expect(started.end).toBeNull();
  });

  it('throws Error when the "running" entry has ended', () => {
    const ended = { ...RUNNING, end: '2026-12-16T10:00:00.000Z' };
    expect(() =>
      startTimer(ended, {}, NOW, { id: 'e9', settings: SETTINGS }),
    ).toThrow(/not running/);
  });

  it('throws Error when runningProject is not the running entry project', () => {
    expect(() =>
      startTimer(RUNNING, {}, NOW, {
        id: 'e9',
        settings: SETTINGS,
        runningProject: { ...PROJECT, id: 'other' },
      }),
    ).toThrow(/project/);
  });
});

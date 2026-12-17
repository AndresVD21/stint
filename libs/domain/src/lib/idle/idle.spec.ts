import type { TimeEntry } from '../models/time-entry';
import { splitByLocalDay } from '../time/split-by-local-day';
import { keepIdleTime, resolveIdle } from './idle';

const SETTINGS = {
  idleThresholdMinutes: 10,
  idleAction: 'stop' as const,
  defaultRateCents: 5000,
  currency: 'EUR',
};
const PROJECT = { id: 'p1', hourlyRateCents: 8000, currency: 'EUR' };
const NOW = '2026-12-16T12:00:00.000Z';

const RUNNING: TimeEntry = {
  id: 'e1',
  projectId: 'p1',
  start: '2026-12-16T09:00:00.000Z',
  end: null,
  billable: true,
  lastActiveAt: '2026-12-16T11:59:59.000Z',
};

describe('resolveIdle', () => {
  it('idle ends the entry threshold before now', () => {
    expect(
      resolveIdle(RUNNING, { type: 'idle' }, NOW, SETTINGS, PROJECT),
    ).toEqual({
      entry: {
        ...RUNNING,
        end: '2026-12-16T11:50:00.000Z',
        stopReason: 'idle',
        rateCentsSnapshot: 8000,
      },
      awaySeconds: 600,
      action: 'stop',
    });
  });

  it('uses idleThresholdMinutes from settings', () => {
    const result = resolveIdle(
      RUNNING,
      { type: 'idle' },
      NOW,
      { ...SETTINGS, idleThresholdMinutes: 3 },
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T11:57:00.000Z');
    expect(result?.awaySeconds).toBe(180);
  });

  it('locked by an active user ends the entry at now', () => {
    const result = resolveIdle(
      RUNNING,
      { type: 'locked', userIdle: false },
      NOW,
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe(NOW);
    expect(result?.entry.stopReason).toBe('locked');
    expect(result?.awaySeconds).toBe(0);
  });

  it('locked by an already idle user ends the entry threshold before now', () => {
    const result = resolveIdle(
      RUNNING,
      { type: 'locked', userIdle: true },
      NOW,
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T11:50:00.000Z');
    expect(result?.entry.stopReason).toBe('locked');
    expect(result?.awaySeconds).toBe(600);
  });

  it('sleep ends the entry at the last tick before the gap', () => {
    const result = resolveIdle(
      RUNNING,
      { type: 'sleep', lastTickAt: '2026-12-16T11:00:00.000Z' },
      NOW,
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T11:00:00.000Z');
    expect(result?.entry.stopReason).toBe('sleep');
    expect(result?.awaySeconds).toBe(3600);
  });

  it('sleep below the threshold does not stop', () => {
    expect(
      resolveIdle(
        RUNNING,
        { type: 'sleep', lastTickAt: '2026-12-16T11:55:00.000Z' },
        NOW,
        SETTINGS,
        PROJECT,
      ),
    ).toBeNull();
  });

  it('sleep of exactly the threshold stops (>=)', () => {
    expect(
      resolveIdle(
        RUNNING,
        { type: 'sleep', lastTickAt: '2026-12-16T11:50:00.000Z' },
        NOW,
        SETTINGS,
        PROJECT,
      )?.entry.end,
    ).toBe('2026-12-16T11:50:00.000Z');
  });

  it('closed ends the entry at lastActiveAt', () => {
    const result = resolveIdle(
      { ...RUNNING, lastActiveAt: '2026-12-16T10:00:00.000Z' },
      { type: 'closed' },
      NOW,
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T10:00:00.000Z');
    expect(result?.entry.stopReason).toBe('closed');
    expect(result?.awaySeconds).toBe(7200);
  });

  it('closed below the threshold does not stop', () => {
    expect(
      resolveIdle(
        { ...RUNNING, lastActiveAt: '2026-12-16T11:51:00.000Z' },
        { type: 'closed' },
        NOW,
        SETTINGS,
        PROJECT,
      ),
    ).toBeNull();
  });

  it('closed at exactly the threshold stops (>=)', () => {
    expect(
      resolveIdle(
        { ...RUNNING, lastActiveAt: '2026-12-16T11:50:00.000Z' },
        { type: 'closed' },
        NOW,
        SETTINGS,
        PROJECT,
      )?.entry.end,
    ).toBe('2026-12-16T11:50:00.000Z');
  });

  it('closed without lastActiveAt uses the start', () => {
    const noHeartbeat: TimeEntry = {
      id: 'e1',
      projectId: 'p1',
      start: '2026-12-16T09:00:00.000Z',
      end: null,
      billable: true,
    };
    const result = resolveIdle(
      noHeartbeat,
      { type: 'closed' },
      NOW,
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T09:00:00.000Z');
    expect(result?.awaySeconds).toBe(3 * 3600);
  });

  it('idle that began before the entry started gives a zero-length entry', () => {
    const late = { ...RUNNING, start: '2026-12-16T11:55:00.000Z' };
    const result = resolveIdle(late, { type: 'idle' }, NOW, SETTINGS, PROJECT);
    expect(result?.entry.end).toBe('2026-12-16T11:55:00.000Z');
    expect(result?.entry.stopReason).toBe('idle');
    expect(result?.awaySeconds).toBe(300);
  });

  it('a sleep tick before the entry start is clamped to the start', () => {
    const late = { ...RUNNING, start: '2026-12-16T11:30:00.000Z' };
    expect(
      resolveIdle(
        late,
        { type: 'sleep', lastTickAt: '2026-12-16T11:00:00.000Z' },
        NOW,
        SETTINGS,
        PROJECT,
      )?.entry.end,
    ).toBe('2026-12-16T11:30:00.000Z');
  });

  it('a lastActiveAt after now is not a stop (below threshold)', () => {
    expect(
      resolveIdle(
        { ...RUNNING, lastActiveAt: '2026-12-16T12:05:00.000Z' },
        { type: 'closed' },
        NOW,
        SETTINGS,
        PROJECT,
      ),
    ).toBeNull();
  });

  it('clamps a locked end to the start when now is before the start', () => {
    const result = resolveIdle(
      { ...RUNNING, start: '2026-12-16T12:00:30.000Z' },
      { type: 'locked', userIdle: false },
      NOW,
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T12:00:30.000Z');
    expect(result?.awaySeconds).toBe(0);
  });

  it('a sleep gap across local midnight ends at lastTickAt and splits correctly', () => {
    const evening: TimeEntry = {
      ...RUNNING,
      start: '2026-12-16T21:00:00.000Z', // 22:00 Madrid
      lastActiveAt: '2026-12-16T22:30:00.000Z',
    };
    const result = resolveIdle(
      evening,
      { type: 'sleep', lastTickAt: '2026-12-16T22:30:00.000Z' }, // 23:30 Madrid
      '2026-12-17T06:00:00.000Z', // 07:00 Madrid next day
      SETTINGS,
      PROJECT,
    );
    expect(result?.entry.end).toBe('2026-12-16T22:30:00.000Z');
    expect(result?.awaySeconds).toBe(7.5 * 3600);
    expect(
      splitByLocalDay(
        result?.entry ?? evening,
        'Europe/Madrid',
        '2026-12-17T06:00:00.000Z',
      ).map((s) => [s.day, s.seconds]),
    ).toEqual([['2026-12-16', 5400]]);
  });

  it('snapshots the rate (default without a project)', () => {
    const unassigned: TimeEntry = {
      id: 'e2',
      start: '2026-12-16T09:00:00.000Z',
      end: null,
      billable: true,
    };
    expect(
      resolveIdle(unassigned, { type: 'idle' }, NOW, SETTINGS)?.entry
        .rateCentsSnapshot,
    ).toBe(5000);
  });

  it("action mirrors settings.idleAction ('ask')", () => {
    expect(
      resolveIdle(
        RUNNING,
        { type: 'idle' },
        NOW,
        { ...SETTINGS, idleAction: 'ask' },
        PROJECT,
      )?.action,
    ).toBe('ask');
  });

  it('returns null for an entry that is not running', () => {
    const ended = { ...RUNNING, end: '2026-12-16T10:00:00.000Z' };
    for (const signal of [
      { type: 'idle' },
      { type: 'locked', userIdle: false },
      { type: 'sleep', lastTickAt: '2026-12-16T09:30:00.000Z' },
      { type: 'closed' },
    ] as const) {
      expect(resolveIdle(ended, signal, NOW, SETTINGS, PROJECT)).toBeNull();
    }
  });

  it('writes whole-second timestamps', () => {
    expect(
      resolveIdle(
        RUNNING,
        { type: 'idle' },
        '2026-12-16T12:00:00.800Z',
        SETTINGS,
        PROJECT,
      )?.entry.end,
    ).toBe('2026-12-16T11:50:00.000Z');
  });

  it('does not mutate the entry', () => {
    const entry = Object.freeze({ ...RUNNING });
    resolveIdle(entry, { type: 'idle' }, NOW, SETTINGS, PROJECT);
    expect(entry.end).toBeNull();
  });

  it.each([0, -1, 1.5])(
    'throws RangeError for idleThresholdMinutes %d',
    (idleThresholdMinutes) => {
      expect(() =>
        resolveIdle(
          RUNNING,
          { type: 'idle' },
          NOW,
          { ...SETTINGS, idleThresholdMinutes },
          PROJECT,
        ),
      ).toThrow(RangeError);
    },
  );
});

describe('keepIdleTime', () => {
  const stoppedByIdle: TimeEntry = {
    ...RUNNING,
    end: '2026-12-16T11:50:00.000Z',
    stopReason: 'idle',
    rateCentsSnapshot: 8000,
  };

  it('sets end = now and stopReason manual, keeping the snapshot', () => {
    expect(keepIdleTime(stoppedByIdle, NOW)).toEqual({
      ...stoppedByIdle,
      end: NOW,
      stopReason: 'manual',
      rateCentsSnapshot: 8000,
    });
  });

  it.each(['idle', 'locked', 'sleep', 'closed'] as const)(
    'accepts an entry stopped by %s',
    (stopReason) => {
      expect(keepIdleTime({ ...stoppedByIdle, stopReason }, NOW).end).toBe(NOW);
    },
  );

  it('accepts now === end', () => {
    expect(keepIdleTime(stoppedByIdle, stoppedByIdle.end as string).end).toBe(
      stoppedByIdle.end,
    );
  });

  it('truncates now to whole seconds', () => {
    expect(keepIdleTime(stoppedByIdle, '2026-12-16T12:00:00.999Z').end).toBe(
      NOW,
    );
  });

  it('does not mutate the entry', () => {
    const entry = Object.freeze({ ...stoppedByIdle });
    keepIdleTime(entry, NOW);
    expect(entry.stopReason).toBe('idle');
  });

  it('throws Error on a running entry', () => {
    expect(() => keepIdleTime(RUNNING, NOW)).toThrow(/running/);
  });

  it.each(['manual', 'switch', undefined] as const)(
    'throws Error on an entry stopped with reason %s',
    (stopReason) => {
      expect(() => keepIdleTime({ ...stoppedByIdle, stopReason }, NOW)).toThrow(
        /not stopped by idle/,
      );
    },
  );

  it('throws RangeError when now is before end', () => {
    expect(() =>
      keepIdleTime(stoppedByIdle, '2026-12-16T11:49:59.000Z'),
    ).toThrow(RangeError);
  });
});

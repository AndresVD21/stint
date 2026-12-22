import type { TimeEntry } from '../models/time-entry';
import { stopEntry } from '../timer/timer';
import { keepableUntil, reopenEntry } from './away';
import { keepIdleTime, resolveIdle } from './idle';

const at = (time: string) => `2026-12-16T${time}.000Z`;

const RUNNING: TimeEntry = {
  id: 'e1',
  projectId: 'p1',
  taskId: 't1',
  note: 'Specs',
  start: at('09:00:00'),
  end: null,
  billable: false,
  lastActiveAt: at('14:00:00'),
};
const STOPPED: TimeEntry = {
  ...RUNNING,
  end: at('14:00:00'),
  stopReason: 'locked',
  rateCentsSnapshot: 8000,
};
const PROJECT = { id: 'p1', hourlyRateCents: 8000, currency: 'EUR' };
const SETTINGS = {
  idleThresholdMinutes: 10,
  idleAction: 'ask' as const,
  defaultRateCents: 5000,
  currency: 'EUR',
};

describe('reopenEntry', () => {
  const NOW = at('14:47:00');

  it.each(['idle', 'locked', 'sleep', 'closed'] as const)(
    'runs an entry stopped by %s again, without stopReason and snapshot',
    (stopReason) => {
      const reopened = reopenEntry({ ...STOPPED, stopReason }, NOW);
      expect(reopened).toStrictEqual({ ...RUNNING, lastActiveAt: NOW });
      expect('stopReason' in reopened).toBe(false);
      expect('rateCentsSnapshot' in reopened).toBe(false);
    },
  );

  it('sets lastActiveAt when the entry had none', () => {
    const { lastActiveAt, ...without } = STOPPED;
    expect(lastActiveAt).toBeDefined();
    expect(reopenEntry(without, NOW).lastActiveAt).toBe(NOW);
  });

  it('writes lastActiveAt as whole seconds in UTC', () => {
    expect(
      reopenEntry(STOPPED, '2026-12-16T15:47:00.999+01:00').lastActiveAt,
    ).toBe(NOW);
  });

  it('works on a zero-length entry', () => {
    expect(reopenEntry({ ...STOPPED, end: STOPPED.start }, NOW)).toStrictEqual({
      ...RUNNING,
      lastActiveAt: NOW,
    });
  });

  it('is not stopped again as closed right after reopening', () => {
    expect(
      resolveIdle(
        reopenEntry(STOPPED, NOW),
        { type: 'closed' },
        at('14:48:00'),
        SETTINGS,
        PROJECT,
      ),
    ).toBeNull();
  });

  it('gets a new snapshot from the current rate when it stops', () => {
    expect(
      stopEntry(reopenEntry(STOPPED, NOW), at('15:00:00'), 'manual', {
        settings: SETTINGS,
        project: { ...PROJECT, hourlyRateCents: 9000 },
      }),
    ).toStrictEqual({
      ...RUNNING,
      lastActiveAt: NOW,
      end: at('15:00:00'),
      stopReason: 'manual',
      rateCentsSnapshot: 9000,
    });
  });

  it('does not mutate the entry', () => {
    const entry = Object.freeze({ ...STOPPED });
    reopenEntry(entry, NOW);
    expect(entry).toStrictEqual(STOPPED);
  });

  it('throws Error on a running entry', () => {
    expect(() => reopenEntry(RUNNING, NOW)).toThrow(/running/);
    // A leftover idle reason does not make a running entry reopenable.
    expect(() => reopenEntry({ ...RUNNING, stopReason: 'idle' }, NOW)).toThrow(
      /running/,
    );
  });

  it.each(['manual', 'switch', undefined] as const)(
    'throws Error on an entry stopped with reason %s',
    (stopReason) => {
      expect(() => reopenEntry({ ...STOPPED, stopReason }, NOW)).toThrow(
        /not stopped by idle/,
      );
    },
  );

  it('throws RangeError for an invalid now', () => {
    expect(() => reopenEntry(STOPPED, 'later')).toThrow(RangeError);
  });
});

describe('keepableUntil', () => {
  const UNTIL = at('16:00:00');
  const entry = (id: string, start: string, end: string | null): TimeEntry => ({
    id,
    start: at(start),
    end: end === null ? null : at(end),
    billable: true,
  });

  it('returns until when there is no other entry', () => {
    expect(keepableUntil(STOPPED, [], UNTIL)).toBe(UNTIL);
  });

  it('stops at the start of the next entry, ended or running', () => {
    for (const end of ['15:30:00', null]) {
      expect(
        keepableUntil(STOPPED, [entry('e2', '15:00:00', end)], UNTIL),
      ).toBe(at('15:00:00'));
    }
  });

  it('stops at the earliest of several later entries, in any order', () => {
    const others = [
      entry('e4', '15:40:00', null),
      entry('e2', '14:20:00', '14:30:00'),
      entry('e3', '15:00:00', '15:30:00'),
    ];
    expect(keepableUntil(STOPPED, others, UNTIL)).toBe(at('14:20:00'));
    expect(keepableUntil(STOPPED, [...others].reverse(), UNTIL)).toBe(
      at('14:20:00'),
    );
  });

  it.each([
    ['starts before and ends after', '13:00:00', '15:00:00'],
    ['starts before and still runs', '13:00:00', null],
    ['starts exactly at the end', '14:00:00', '15:00:00'],
    ['starts exactly at the end and runs', '14:00:00', null],
    ['ends one second later', '13:00:00', '14:00:01'],
  ])('returns null when another entry %s', (_, start, end) => {
    expect(keepableUntil(STOPPED, [entry('e2', start, end)], UNTIL)).toBeNull();
  });

  it('returns null when only one of several entries covers the end', () => {
    expect(
      keepableUntil(
        STOPPED,
        [entry('e2', '15:00:00', null), entry('e3', '13:00:00', '14:10:00')],
        UNTIL,
      ),
    ).toBeNull();
  });

  it.each([
    ['ends before the stop', '08:00:00', '08:30:00'],
    ['lies inside the stopped entry', '10:00:00', '11:00:00'],
    ['ends exactly at the stop', '13:00:00', '14:00:00'],
    ['starts exactly at until', '16:00:00', null],
    ['starts after until', '17:00:00', null],
    ['has zero length at the stop', '14:00:00', '14:00:00'],
    ['has zero length during the away time', '15:00:00', '15:00:00'],
  ])('ignores another entry that %s', (_, start, end) => {
    expect(keepableUntil(STOPPED, [entry('e2', start, end)], UNTIL)).toBe(
      UNTIL,
    );
  });

  it('ignores the stopped entry itself by ID, even a stale running copy', () => {
    expect(keepableUntil(STOPPED, [{ ...STOPPED }, RUNNING], UNTIL)).toBe(
      UNTIL,
    );
  });

  it('returns null when until is not after the end (clock skew)', () => {
    expect(keepableUntil(STOPPED, [], at('14:00:00'))).toBeNull();
    expect(keepableUntil(STOPPED, [], at('13:00:00'))).toBeNull();
    expect(keepableUntil(STOPPED, [], '2026-12-16T14:00:00.999Z')).toBeNull();
  });

  it('allows a single second', () => {
    expect(keepableUntil(STOPPED, [], at('14:00:01'))).toBe(at('14:00:01'));
  });

  it('works on a zero-length stopped entry', () => {
    const zero = { ...STOPPED, end: STOPPED.start };
    expect(keepableUntil(zero, [], UNTIL)).toBe(UNTIL);
    expect(
      keepableUntil(zero, [entry('e2', '09:00:00', null)], UNTIL),
    ).toBeNull();
  });

  it('returns whole seconds in UTC and compares instants, not strings', () => {
    expect(keepableUntil(STOPPED, [], '2026-12-16T17:00:00.999+01:00')).toBe(
      UNTIL,
    );
    const next = {
      ...entry('e2', '15:00:00', null),
      start: '2026-12-16T16:00:00.700+01:00',
    };
    expect(keepableUntil(STOPPED, [next], UNTIL)).toBe(at('15:00:00'));
  });

  it('crosses midnight', () => {
    const until = '2026-12-17T07:30:00.000Z';
    expect(keepableUntil(STOPPED, [], until)).toBe(until);
  });

  it('gives an end keepIdleTime accepts, touching the next entry', () => {
    const next = entry('e2', '15:00:00', null);
    const end = keepableUntil(STOPPED, [next], UNTIL);
    expect(keepIdleTime(STOPPED, end as string).end).toBe(next.start);
  });

  it('does not depend on the stop reason', () => {
    expect(keepableUntil({ ...STOPPED, stopReason: 'manual' }, [], UNTIL)).toBe(
      UNTIL,
    );
  });

  it('throws Error when stopped is running', () => {
    expect(() => keepableUntil(RUNNING, [], UNTIL)).toThrow(/running/);
  });

  it('throws RangeError for an invalid until', () => {
    expect(() => keepableUntil(STOPPED, [], 'later')).toThrow(RangeError);
  });
});

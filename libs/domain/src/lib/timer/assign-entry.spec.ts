import type { TimeEntry } from '../models/time-entry';
import { assignEntry } from './assign-entry';
import { stopEntry } from './timer';

const PROJECT = { id: 'p1', hourlyRateCents: 8000, currency: 'EUR' };
const TASK = { id: 't1', projectId: 'p1' };
const GENERAL = { id: 't2' };

const RUNNING: TimeEntry = {
  id: 'e1',
  note: 'Specs',
  start: '2026-12-16T09:00:00.000Z',
  end: null,
  billable: false,
  lastActiveAt: '2026-12-16T09:30:00.000Z',
};
const ENDED: TimeEntry = {
  ...RUNNING,
  end: '2026-12-16T10:00:00.000Z',
  stopReason: 'manual',
  rateCentsSnapshot: 5000,
};

describe('assignEntry', () => {
  describe('running entry', () => {
    it('sets task and project without a rate snapshot', () => {
      const assigned = assignEntry(RUNNING, TASK, PROJECT);
      expect(assigned).toStrictEqual({
        ...RUNNING,
        taskId: 't1',
        projectId: 'p1',
      });
      expect('rateCentsSnapshot' in assigned).toBe(false);
    });

    it('sets only the task for a general task', () => {
      const assigned = assignEntry(RUNNING, GENERAL);
      expect(assigned).toStrictEqual({ ...RUNNING, taskId: 't2' });
      expect('projectId' in assigned).toBe(false);
    });

    it('takes the project rate when it stops later', () => {
      const stopped = stopEntry(
        assignEntry(RUNNING, TASK, PROJECT),
        '2026-12-16T10:00:00.000Z',
        'manual',
        {
          settings: { defaultRateCents: 5000, currency: 'EUR' },
          project: PROJECT,
        },
      );
      expect(stopped.rateCentsSnapshot).toBe(8000);
    });
  });

  describe('ended entry', () => {
    it('takes the rate of the project and changes nothing else', () => {
      expect(assignEntry(ENDED, TASK, PROJECT)).toStrictEqual({
        ...ENDED,
        taskId: 't1',
        projectId: 'p1',
        rateCentsSnapshot: 8000,
      });
    });

    it('takes a project rate of 0', () => {
      expect(
        assignEntry(ENDED, TASK, { ...PROJECT, hourlyRateCents: 0 })
          .rateCentsSnapshot,
      ).toBe(0);
    });

    it('keeps the snapshot with a general task', () => {
      const assigned = assignEntry(ENDED, GENERAL);
      expect(assigned).toStrictEqual({ ...ENDED, taskId: 't2' });
      expect('projectId' in assigned).toBe(false);
    });

    it('keeps the snapshot when the project has no rate', () => {
      expect(
        assignEntry(ENDED, TASK, { id: 'p1', currency: 'EUR' }),
      ).toStrictEqual({ ...ENDED, taskId: 't1', projectId: 'p1' });
    });

    it('keeps the snapshot when the project is not given (deleted)', () => {
      expect(assignEntry(ENDED, TASK)).toStrictEqual({
        ...ENDED,
        taskId: 't1',
        projectId: 'p1',
      });
    });

    it('works on a zero-length entry', () => {
      const zero = { ...ENDED, end: ENDED.start };
      expect(assignEntry(zero, TASK, PROJECT)).toStrictEqual({
        ...zero,
        taskId: 't1',
        projectId: 'p1',
        rateCentsSnapshot: 8000,
      });
    });

    it('keeps the idle stopReason, so the time can still be kept', () => {
      expect(
        assignEntry({ ...ENDED, stopReason: 'locked' }, TASK, PROJECT)
          .stopReason,
      ).toBe('locked');
    });
  });

  it('does not mutate the entry', () => {
    const entry = Object.freeze({ ...ENDED });
    expect(assignEntry(entry, TASK, PROJECT)).not.toBe(entry);
    expect(entry).toStrictEqual(ENDED);
  });

  it.each([
    { taskId: 't9' },
    { projectId: 'p1' },
    { taskId: 't1', projectId: 'p1' },
  ])('throws Error when the entry already has %j', (assigned) => {
    for (const entry of [RUNNING, ENDED]) {
      expect(() =>
        assignEntry({ ...entry, ...assigned }, TASK, PROJECT),
      ).toThrow(/already/);
    }
  });

  it('throws Error when project is not the project of the task', () => {
    const other = { ...PROJECT, id: 'other' };
    for (const entry of [RUNNING, ENDED]) {
      expect(() => assignEntry(entry, TASK, other)).toThrow(/project/);
      expect(() => assignEntry(entry, GENERAL, PROJECT)).toThrow(/project/);
    }
  });
});

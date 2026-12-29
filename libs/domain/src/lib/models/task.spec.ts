import { createTask, findGeneralTask } from './task';
import type { Task } from './task';

const CTX = { id: 't1', now: '2026-12-16T10:00:00.000Z' };

describe('createTask', () => {
  it('sets id, createdAt = now and archived: false', () => {
    expect(createTask({ projectId: 'p1', name: 'Design' }, CTX)).toEqual({
      id: 't1',
      projectId: 'p1',
      name: 'Design',
      archived: false,
      createdAt: '2026-12-16T10:00:00.000Z',
    });
  });

  it('trims the name', () => {
    expect(createTask({ projectId: 'p1', name: '  Design ' }, CTX).name).toBe(
      'Design',
    );
  });

  it('writes createdAt as whole seconds in UTC', () => {
    expect(
      createTask(
        { projectId: 'p1', name: 'Design' },
        { id: 't1', now: '2026-12-16T10:00:00.999Z' },
      ).createdAt,
    ).toBe('2026-12-16T10:00:00.000Z');
  });

  it.each(['', '  '])('rejects the empty name %j', (name) => {
    expect(() => createTask({ projectId: 'p1', name }, CTX)).toThrow(
      RangeError,
    );
  });

  it.each(['', '  '])('rejects the empty projectId %j', (projectId) => {
    expect(() => createTask({ projectId, name: 'Design' }, CTX)).toThrow(
      RangeError,
    );
  });

  it.each([{ name: 'Admin' }, { name: 'Admin', projectId: undefined }])(
    'builds a general task without a projectId key from %j',
    (input) => {
      const task = createTask(input, CTX);
      expect(task).toStrictEqual({
        id: 't1',
        name: 'Admin',
        archived: false,
        createdAt: '2026-12-16T10:00:00.000Z',
      });
      expect('projectId' in task).toBe(false);
    },
  );

  it.each(['', '  '])(
    'rejects the empty name %j for a general task',
    (name) => {
      expect(() => createTask({ name }, CTX)).toThrow(RangeError);
    },
  );
});

describe('findGeneralTask', () => {
  const task = (id: string, name: string, rest: Partial<Task> = {}): Task => ({
    id,
    name,
    archived: false,
    createdAt: CTX.now,
    ...rest,
  });
  const admin = task('t1', 'Admin');

  it.each(['Admin', 'admin', 'ADMIN', ' admin ', '\tAdmin\n'])(
    'finds Admin for %j',
    (name) => {
      expect(findGeneralTask([task('t0', 'Email'), admin], name)).toBe(admin);
    },
  );

  it('ignores case and surrounding spaces in the stored name too', () => {
    const stored = task('t1', ' ÉTUDES ');
    expect(findGeneralTask([stored], 'études')).toBe(stored);
  });

  it('matches the whole name only', () => {
    expect(findGeneralTask([admin], 'Adm')).toBeUndefined();
    expect(findGeneralTask([admin], 'Admin work')).toBeUndefined();
  });

  it('skips archived tasks and tasks in projects', () => {
    const archived = task('t2', 'Admin', { archived: true });
    const inProject = task('t3', 'Admin', { projectId: 'p1' });
    expect(findGeneralTask([archived, inProject], 'Admin')).toBeUndefined();
    expect(findGeneralTask([archived, inProject, admin], 'Admin')).toBe(admin);
  });

  it.each(['', '  '])('finds nothing for the blank name %j', (name) => {
    expect(findGeneralTask([admin, task('t2', '')], name)).toBeUndefined();
  });

  it('finds nothing in an empty list', () => {
    expect(findGeneralTask([], 'Admin')).toBeUndefined();
  });
});

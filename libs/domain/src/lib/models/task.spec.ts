import { createTask } from './task';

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
});

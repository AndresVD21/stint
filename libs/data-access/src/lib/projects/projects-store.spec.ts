import { setupTabs, seed, testProject, testTask } from '../testing/test-tabs';

describe('ProjectsStore', () => {
  const tabs = setupTabs('2026-01-15T12:00:00.000Z');

  it('S8: groups general tasks first, then projects by name', async () => {
    await seed(tabs.name, {
      projects: [
        testProject('p1', { name: 'Website' }),
        testProject('p2', { name: 'app' }),
        testProject('p3', { name: 'Old', archived: true }),
        testProject('p4', { name: 'Empty' }),
        testProject('p5', { name: 'Only archived tasks' }),
      ],
      tasks: [
        testTask('t1', { projectId: 'p1', name: 'Build' }),
        testTask('t2', { projectId: 'p1', name: 'admin' }),
        testTask('t3', { projectId: 'p2' }),
        testTask('t4', { projectId: 'p3' }),
        testTask('t5', { projectId: 'p5', archived: true }),
        testTask('t6', { projectId: 'deleted' }),
        testTask('t7', { name: 'Mail' }),
        testTask('t8', { name: 'Calls' }),
        testTask('t9', { archived: true }),
      ],
    });
    const tab = tabs.open();
    expect(tab.projects.groups()).toEqual([]);
    await vi.waitFor(() =>
      expect(
        tab.projects
          .groups()
          .map(({ project, tasks }) => [
            project?.name ?? null,
            tasks.map((task) => task.name),
          ]),
      ).toEqual([
        [null, ['Calls', 'Mail']],
        ['app', ['t3']],
        ['Website', ['admin', 'Build']],
      ]),
    );
  });

  it('creates a general task that then appears in groups', async () => {
    const tab = tabs.open();
    const task = await tab.projects.createGeneralTask('  Admin ');
    expect(task).toEqual({
      id: expect.any(String),
      name: 'Admin',
      archived: false,
      createdAt: '2026-01-15T12:00:00.000Z',
    });
    expect(task).not.toHaveProperty('projectId');
    await vi.waitFor(() =>
      expect(tab.projects.groups()).toEqual([{ project: null, tasks: [task] }]),
    );
  });

  it('S7: two tabs creating the same task get the same one', async () => {
    const [first, second] = [tabs.open(), tabs.open()];
    const [a, b] = await Promise.all([
      first.projects.createGeneralTask('Admin'),
      second.projects.createGeneralTask('admin'),
    ]);
    expect(a).toEqual(b);
    expect(await first.database.write(({ tasks }) => tasks.all())).toHaveLength(
      1,
    );
  });

  it('rejects a blank name', async () => {
    await expect(tabs.open().projects.createGeneralTask('  ')).rejects.toThrow(
      RangeError,
    );
  });
});

import { expect, test } from './support/stint';
import { at } from './support/time';

// The picker while nothing runs. With a running timer: timer.spec.ts.

test.beforeEach(({ stint }) => stint.open(at('12:00')));

test('lists general tasks first, then projects, and nothing archived', async ({
  stint,
}) => {
  await stint.openPicker();
  await expect(stint.options.getByRole('group')).toHaveCount(3);
  await expect(stint.options.getByRole('option')).toHaveText(
    ['No task', 'Admin', 'Email', 'Review', 'Write proposal', 'Homepage'],
    { useInnerText: true },
  );
  await expect(
    stint.options.getByRole('group', { name: 'Acme' }).getByRole('option'),
  ).toHaveCount(2);
});

test('U4: typing filters by task and by project', async ({ page, stint }) => {
  await stint.openPicker();
  await page.keyboard.type('acme');
  await expect(stint.options.getByRole('option')).toContainText([
    'Review',
    'Write proposal',
    'Create "acme"',
  ]);
  await stint.picker.fill('home');
  await expect(stint.options.getByRole('option')).toContainText([
    'Homepage',
    'Create "home"',
  ]);
});

test('U4: arrows only move, Enter picks, Escape changes nothing', async ({
  page,
  stint,
}) => {
  await page.keyboard.press('ControlOrMeta+k');
  await expect(stint.options).toBeVisible();
  await expect(stint.picker).toBeFocused();
  await expect(stint.option('No task')).toHaveAttribute('data-active', 'true');

  await page.keyboard.press('ArrowDown');
  await expect(stint.option('Admin')).toHaveAttribute('data-active', 'true');
  await expect(stint.option('Admin')).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('Enter');
  await expect(stint.options).toBeHidden();
  await expect(stint.picker).toHaveValue('Admin');

  await page.keyboard.press('ArrowDown');
  await expect(stint.options).toBeVisible();
  await page.keyboard.type('home');
  await expect(stint.option('Homepage')).toHaveAttribute('data-active', 'true');
  await page.keyboard.press('Escape');
  await expect(stint.options).toBeHidden();
  await expect(stint.picker).toHaveValue('Admin');
  expect((await stint.stored()).entries).toEqual([]);
});

test('U2: S types a letter in the picker', async ({ page, stint }) => {
  await stint.openPicker();
  await page.keyboard.press('s');
  await expect(stint.picker).toHaveValue('s');
  await expect(stint.start).toBeVisible();
  // A command would have failed or saved something; neither happened.
  await expect(stint.bar.getByRole('alert')).toBeEmpty();
  expect((await stint.stored()).entries).toEqual([]);
});

test('U9: a new name creates one general task and selects it', async ({
  page,
  stint,
}) => {
  await stint.openPicker();
  await page.keyboard.type('  Tax return ');
  await expect(stint.options.getByRole('option')).toHaveText([
    /Create "Tax return"/,
  ]);
  await page.keyboard.press('Enter');
  await expect(stint.picker).toHaveValue('Tax return');

  const { tasks, entries } = await stint.stored();
  const created = tasks.filter((task) => task.name === 'Tax return');
  expect(created).toHaveLength(1);
  expect(created[0]).not.toHaveProperty('projectId');
  expect(entries).toEqual([]);

  await stint.reload();
  await stint.openPicker();
  await expect(stint.option('Tax return')).toBeVisible();
});

test('U9: only the name of an existing general task offers no Create', async ({
  stint,
}) => {
  await stint.openPicker();
  await stint.picker.fill('aDMIN ');
  await expect(stint.options.getByRole('option')).toHaveText([/Admin/]);

  for (const name of ['Homepage', 'Filing']) {
    // One is a task in a project, the other an archived general task.
    await stint.picker.fill(name);
    await expect(
      stint.options.getByRole('option', { name: `Create "${name}"` }),
    ).toBeVisible();
  }
});

test('U3: Space scrolls the page and starts nothing', async ({
  page,
  stint,
}) => {
  await page.setViewportSize({ width: 1280, height: 200 });
  await page.getByRole('heading', { level: 1 }).click();
  await page.keyboard.press('Space');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect(stint.bar.getByRole('alert')).toBeEmpty();
  expect((await stint.stored()).entries).toEqual([]);
});

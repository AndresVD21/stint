import {
  ACME_RATE,
  DEFAULT_RATE,
  endedEntry,
  runningEntry,
} from './support/data';
import { expect, test } from './support/stint';
import { at, minutes, secondsOf, YESTERDAY } from './support/time';

const proposal = { taskId: 'proposal', projectId: 'acme' };

test('U5: the total is the sum of the rows, with only today’s part of each', async ({
  page,
  stint,
}) => {
  await stint.open(at('12:00'), {
    entries: [
      endedEntry('old', at('10:00', YESTERDAY), at('11:00', YESTERDAY)),
      endedEntry('night', at('23:30', YESTERDAY), at('00:20'), proposal),
      endedEntry('general', at('08:40'), at('09:05'), { taskId: 'admin' }),
      endedEntry('none', at('09:05'), at('10:47')),
    ],
  });
  await expect(stint.rows).toHaveCount(3);

  const night = stint.row('Write proposal');
  await expect(night).toContainText('0:20:00');
  await expect(night).toContainText('00:00–00:20');
  await expect(night).toContainText('Started yesterday, 23:30');
  await expect(night).toContainText('Acme');
  await expect(stint.row('Admin')).toContainText('General task');
  await expect(stint.rows.first()).toContainText('No task'); // newest first

  const durations = await stint.rows
    .getByText(/^\s*Duration\s*\d+:\d\d:\d\d\s*$/)
    .allInnerTexts();
  const sum = durations
    .map((text) => secondsOf(text.replace('Duration', '')))
    .reduce((total, seconds) => total + seconds, 0);
  expect(secondsOf(await stint.total.innerText())).toBe(sum);
  await expect(stint.total).toHaveText('2:27:00');
  await expect(page.getByText('Nothing tracked today')).toBeHidden();
});

test('U5: the list changes day at local midnight while a timer runs', async ({
  page,
  stint,
}) => {
  await stint.open(at('23:58', YESTERDAY), {
    entries: [
      endedEntry('before', at('20:00', YESTERDAY), at('21:00', YESTERDAY), {
        taskId: 'admin',
      }),
      runningEntry(at('23:30', YESTERDAY), at('23:58', YESTERDAY), proposal),
    ],
  });
  await expect(stint.row('Write proposal')).toContainText('0:28:');
  await expect(stint.total).toContainText('1:28:');

  await page.clock.runFor(minutes(5)); // 00:03

  await expect(stint.row('Admin')).toBeHidden();
  await expect(stint.row('Write proposal')).toContainText('0:03:');
  await expect(stint.row('Write proposal')).toContainText('00:00–now');
  await expect(stint.total).toContainText('0:03:');
  expect(await stint.entry('running')).toMatchObject({
    start: at('23:30', YESTERDAY),
    end: null,
  });
});

test('U5: the day is the one of the time zone in the settings', async ({
  stint,
}) => {
  // 01:00 in Berlin is 19:00 the day before in New York.
  await stint.open(at('01:00'), {
    settings: { timezone: 'America/New_York' },
    entries: [endedEntry('evening', at('23:30', YESTERDAY), at('00:20'))],
  });
  await expect(stint.row('No task')).toContainText('18:30–19:20');
  await expect(stint.row('No task')).toContainText('0:50:00');
});

test.describe('Assign (U1)', () => {
  const unassigned = endedEntry('open', at('09:05'), at('10:47'));

  test('by mouse, to a task in a project: with its project and rate', async ({
    page,
    stint,
  }) => {
    await stint.open(at('12:00'), { entries: [unassigned] });
    await stint
      .row('No task')
      .getByRole('button', { name: /^Assign/ })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Assign 09:05–10:47' });
    await expect(dialog.getByRole('option', { name: 'No task' })).toBeHidden();
    await dialog.getByRole('option', { name: 'Write proposal' }).click();

    await expect(dialog).toBeHidden();
    await expect(stint.row('Write proposal')).toContainText('Acme');
    expect(await stint.entry('open')).toMatchObject({
      ...proposal,
      rateCentsSnapshot: ACME_RATE,
    });
  });

  test('by keyboard alone, to a new general task: it keeps its rate', async ({
    page,
    stint,
  }) => {
    await stint.open(at('12:00'), { entries: [unassigned] });
    const assign = stint
      .row('No task')
      .getByRole('button', { name: /^Assign/ });
    await stint.picker.focus();
    await expect(async () => {
      await page.keyboard.press('Tab');
      await expect(assign).toBeFocused({ timeout: 100 });
    }).toPass();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('combobox')).toBeFocused();

    // Escape goes back to the button without a change.
    await expect(dialog.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(assign).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('listbox')).toBeVisible();
    await page.keyboard.type('Invoices');
    await expect(
      dialog.getByRole('option', { name: 'Create "Invoices"' }),
    ).toHaveAttribute('data-active', 'true');
    await page.keyboard.press('Enter');

    await expect(stint.row('Invoices')).toContainText('General task');
    const { tasks } = await stint.stored();
    const created = tasks.filter((task) => task.name === 'Invoices');
    expect(created).toHaveLength(1);
    expect(created[0]).not.toHaveProperty('projectId');
    const entry = await stint.entry('open');
    expect(entry).toMatchObject({
      taskId: created[0].id,
      rateCentsSnapshot: DEFAULT_RATE,
    });
    expect(entry).not.toHaveProperty('projectId');
  });
});

for (const height of [800, 600]) {
  test(`the open Assign dialog stays clear of the header at 1280 × ${height}`, async ({
    page,
    stint,
  }) => {
    await page.setViewportSize({ width: 1280, height });
    const hours = Array.from({ length: 12 }, (_, hour) =>
      endedEntry(
        `entry-${hour}`,
        at(`${String(hour).padStart(2, '0')}:00`),
        at(`${String(hour).padStart(2, '0')}:30`),
      ),
    );
    await stint.open(at('12:00'), { entries: hours });
    const dialog = page.getByRole('dialog');

    // Near the top, in the middle and at the bottom of the screen.
    for (const start of ['11', '08', '05', '00']) {
      const assign = page.getByRole('button', {
        name: `Assign ${start}:00–${start}:30`,
      });
      await assign.click();
      await expect(dialog.getByRole('listbox')).toBeVisible();
      const header = await stint.bar.boundingBox();
      const box = await dialog.boundingBox();
      expect(box?.y).toBeGreaterThanOrEqual(
        (header?.y ?? 0) + (header?.height ?? 0),
      );
      await expect(dialog.getByRole('combobox')).toBeInViewport({ ratio: 1 });
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    }
  });
}

test('says so when the browser can’t save, and Start is off', async ({
  page,
  stint,
}) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
  });
  await page.goto('/');
  await expect(stint.bar.getByRole('alert')).toHaveText(
    "Time can't be saved in this browser.",
  );
  await expect(stint.start).toBeDisabled();
  await expect(page.getByText("Stint can't save time here")).toBeVisible();
});

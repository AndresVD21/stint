import { ACME_RATE, runningEntry, stoppedAt1432 } from './support/data';
import { fakeIdleDetector } from './support/idle-detector';
import { expect, test } from './support/stint';
import { at, expectAround, minutes } from './support/time';

// Idle and locked screens. Only Chromium has IdleDetector; here it is a fake one.

const running = runningEntry(at('14:00'), at('14:32'), {
  taskId: 'proposal',
  projectId: 'acme',
});

test('M5: idle ends the entry 10 minutes before the event', async ({
  page,
  stint,
}) => {
  const detector = await fakeIdleDetector(page);
  await stint.open(at('14:32'), { entries: [running] });
  await expect.poll(detector.running).toEqual([minutes(10)]);
  await page.clock.runFor(minutes(20));

  await detector.change({ userState: 'idle' }); // 14:52
  await expect(stint.row('Write proposal')).toContainText('14:00–14:42');
  await expect(stint.row('Write proposal')).toContainText(
    'Stopped: no activity',
  );
  const entry = await stint.entry('running');
  expectAround(entry.end, at('14:42'));
  expect(entry).toMatchObject({
    stopReason: 'idle',
    rateCentsSnapshot: ACME_RATE,
  });

  // The user is back 20 minutes later, before touching Stint.
  await page.clock.runFor(minutes(20));
  await detector.change({ userState: 'active' });
  await expect(stint.banner).toContainText('No activity for 30 min.');
  await stint.banner.getByRole('button', { name: 'Keep the 30 min' }).click();
  await expect(stint.row('Write proposal')).toContainText('14:00–15:12');
});

test('M5: idle soon after the start gives an entry without length, not a negative one', async ({
  page,
  stint,
}) => {
  const detector = await fakeIdleDetector(page);
  await stint.open(at('14:05'), {
    entries: [runningEntry(at('14:00'), at('14:05'))],
  });
  await expect.poll(detector.running).toHaveLength(1);
  await detector.change({ userState: 'idle' });

  await expect(stint.row('No task')).toContainText('0:00:00');
  expect((await stint.entry('running')).end).toBe(at('14:00'));
});

test('M5: a locked screen ends the entry at once while the user is active', async ({
  page,
  stint,
}) => {
  const detector = await fakeIdleDetector(page);
  await stint.open(at('14:32'), { entries: [running] });
  await expect.poll(detector.running).toHaveLength(1);

  await detector.change({ screenState: 'locked' });
  await expect(stint.banner).toContainText('stopped at 14:32.');
  // The detector reports idle later, while the screen is still locked.
  await page.clock.runFor(minutes(10));
  await detector.change({ userState: 'idle' });
  await page.clock.runFor(minutes(37));
  await detector.change({ userState: 'active', screenState: 'unlocked' });

  await expect(stint.banner).toContainText('Screen locked for 47 min.');
  await expect(stint.row('Write proposal')).toContainText('14:00–14:32');
  expect((await stint.entry('running')).stopReason).toBe('locked');
});

test('M5: a screen that locks when the user is already idle ends it 10 minutes earlier', async ({
  page,
  stint,
}) => {
  const detector = await fakeIdleDetector(page);
  await stint.open(at('14:32'), { entries: [running] });
  await expect.poll(detector.running).toHaveLength(1);

  await detector.change({ userState: 'idle', screenState: 'locked' });
  await expect(stint.row('Write proposal')).toContainText('14:00–14:22');
  await expect(stint.row('Write proposal')).toContainText(
    'Stopped: screen locked',
  );
});

test.describe('the first event after 47 minutes of sleep', () => {
  test('M3: "locked" doesn’t count the sleep', async ({ page, stint }) => {
    const detector = await fakeIdleDetector(page);
    await stint.open(at('14:32'), { entries: [running] });
    await expect.poll(detector.running).toHaveLength(1);

    await stint.sleepThen(minutes(47), () =>
      detector.change({ screenState: 'locked' }),
    );
    await expect(stint.row('Write proposal')).toContainText('14:00–14:32');
    const entry = await stint.entry('running');
    expectAround(entry.end, at('14:32'));
    expect(entry.stopReason).toBe('sleep');
  });

  test('"active" ends the entry and is the time of return', async ({
    page,
    stint,
  }) => {
    const detector = await fakeIdleDetector(page);
    await stint.open(at('14:32'), { entries: [running] });
    await expect.poll(detector.running).toHaveLength(1);

    await stint.sleepThen(minutes(47), () => detector.change({}));
    await expect(stint.banner).toContainText('for 47 min.');
    expectAround((await stint.entry('running')).end, at('14:32'));
    expectAround((await stint.stored()).away?.returnedAt, at('15:19'));
  });
});

test('M7: loading the page asks for nothing, the button asks once', async ({
  page,
  stint,
}) => {
  const detector = await fakeIdleDetector(page, 'prompt');
  await stint.open(at('14:32'), { entries: [running] });
  const prompt = page.getByRole('region', { name: 'Idle detection' });
  await expect(prompt).toBeVisible();
  expect(await detector.requests()).toBe(0);
  expect(await detector.running()).toEqual([]);

  await prompt.getByRole('button', { name: 'Enable idle detection' }).click();
  await expect(prompt).toBeHidden();
  await expect.poll(detector.running).toEqual([minutes(10)]);
  expect(await detector.requests()).toBe(1);
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('a dismissed prompt stays away; Settings still offers it', async ({
  page,
  stint,
}) => {
  await fakeIdleDetector(page, 'prompt', 'denied');
  await stint.open(at('14:32'), { entries: [running] });
  const prompt = page.getByRole('region', { name: 'Idle detection' });
  await prompt.getByRole('button', { name: 'Dismiss' }).click();
  await expect(prompt).toBeHidden();
  await stint.reload();
  await expect(stint.row('Write proposal')).toBeVisible();
  await expect(prompt).toBeHidden();

  await stint.goto('/settings');
  const field = page.getByRole('textbox', { name: 'Stop after' });
  await expect(field).toHaveAccessibleDescription(
    /While idle detection is off, this only covers sleep and closing Stint\./,
  );
  await page.getByRole('button', { name: 'Enable idle detection' }).click();
  await expect(page.getByText('Blocked', { exact: true })).toBeVisible();
  await expect(field).toHaveAccessibleDescription(
    /Without idle detection, this only covers sleep and closing Stint\./,
  );
});

test('the prompt waits while the banner asks something else', async ({
  page,
  stint,
}) => {
  await fakeIdleDetector(page, 'prompt');
  await stint.open(at('15:20'), stoppedAt1432());
  await expect(stint.banner).toBeVisible();
  const prompt = page.getByRole('region', { name: 'Idle detection' });
  await expect(prompt).toBeHidden();
  await stint.banner.getByRole('button', { name: 'Dismiss' }).click();
  await expect(prompt).toBeVisible();
});

test('M8: a new threshold in Settings counts for the running entry', async ({
  page,
  stint,
}) => {
  const detector = await fakeIdleDetector(page);
  await stint.open(at('14:32'), { entries: [running] }, '/settings');
  await expect.poll(detector.running).toEqual([minutes(10)]);

  const field = page.getByRole('textbox', { name: 'Stop after' });
  await expect(field).not.toHaveAccessibleDescription(/this only covers sleep/);
  await field.fill('2');
  await field.press('Enter');
  await expect.poll(detector.running).toEqual([minutes(2)]);

  await detector.change({ userState: 'idle' });
  await expect
    .poll(async () => (await stint.entry('running')).stopReason)
    .toBe('idle');
  expectAround((await stint.entry('running')).end, at('14:30'));
});

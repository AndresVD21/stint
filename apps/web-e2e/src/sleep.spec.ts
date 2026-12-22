import {
  ACME_RATE,
  DEFAULT_RATE,
  endedEntry,
  runningEntry,
  stoppedAt1432,
} from './support/data';
import { expect, openTab, test } from './support/stint';
import { at, expectAround, minutes, YESTERDAY } from './support/time';

// The computer slept or the browser was closed: found by the clock alone, in every browser.
// Entries are seeded, so nothing here depends on the Start button.

const running = runningEntry(at('14:00'), at('14:32'));
const inAcme = { taskId: 'proposal', projectId: 'acme' };

test.describe('sleep', () => {
  test('M2: 47 minutes end the entry at the last tick', async ({
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), { entries: [{ ...running, ...inAcme }] });
    await stint.watching();
    await expect(stint.row('Write proposal')).toContainText('Running');

    await page.clock.fastForward(minutes(47));

    await expect(stint.banner).toContainText(
      'Write proposal stopped at 14:32.',
    );
    await expect(stint.row('Write proposal')).toContainText('14:00–14:32');
    await expect(stint.row('Write proposal')).toContainText('Stopped: asleep');
    const entry = await stint.entry('running');
    expectAround(entry.end, at('14:32'));
    expect(entry.stopReason).toBe('sleep');
    expect(entry.rateCentsSnapshot).toBe(ACME_RATE);
  });

  test('M2: 9 minutes change nothing', async ({ page, stint }) => {
    await stint.open(at('14:32'), { entries: [running] });
    await stint.watching();
    await page.clock.fastForward(minutes(9));

    await expect
      .poll(async () => (await stint.entry('running')).lastActiveAt)
      .toMatch(/T13:4/); // the heartbeat after the gap is saved: 14:41 in Berlin
    await expect(stint.row('No task')).toContainText('0:41:');
    await expect(stint.banner).toBeHidden();
    expect((await stint.entry('running')).end).toBeNull();
  });

  const firstEvents = {
    'a click': (page) => page.getByRole('heading', { level: 1 }).click(),
    'a key press': (page) => page.keyboard.press('Shift'),
    'the window getting focus': (page) =>
      page.evaluate(() => window.dispatchEvent(new Event('focus'))),
    'the page becoming visible': (page) =>
      page.evaluate(() =>
        document.dispatchEvent(new Event('visibilitychange')),
      ),
  } satisfies Record<
    string,
    (page: import('@playwright/test').Page) => unknown
  >;

  for (const [name, happen] of Object.entries(firstEvents)) {
    test(`the gap counts for nothing when ${name} comes before the next tick`, async ({
      page,
      stint,
    }) => {
      await stint.open(at('14:32'), { entries: [running] });
      await stint.watching();
      await expect(stint.row('No task')).toContainText('Running');

      await stint.sleepThen(minutes(47), async () => happen(page));

      await expect(stint.banner).toContainText('stopped at 14:32.');
      const entry = await stint.entry('running');
      expectAround(entry.end, at('14:32'));
      expect(entry.stopReason).toBe('sleep');
    });
  }

  test('sleep across midnight ends the entry on the day before', async ({
    page,
    stint,
  }) => {
    await stint.open(at('23:50', YESTERDAY), {
      entries: [
        runningEntry(at('23:30', YESTERDAY), at('23:50', YESTERDAY), inAcme),
      ],
    });
    await stint.watching();
    await page.clock.fastForward(minutes(47)); // 00:37

    await expect(stint.banner).toContainText('stopped yesterday at 23:50.');
    await expect(page.getByText('Nothing tracked today')).toBeVisible();

    // Kept, the part after midnight belongs to today.
    await page.getByRole('heading', { level: 1 }).click();
    await stint.banner.getByRole('button', { name: /^Keep/ }).click();
    await expect(stint.row('Write proposal')).toContainText('0:37:');
    await expect(stint.row('Write proposal')).toContainText('00:00–00:37');
    await expect(stint.total).toContainText('0:37:');
    expect((await stint.entry('running')).rateCentsSnapshot).toBe(ACME_RATE);
  });

  test('the "You were away" link leads to the banner from another page', async ({
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), { entries: [running] });
    await stint.watching();
    await page.getByRole('link', { name: 'Projects' }).click();
    await page.clock.fastForward(minutes(47));

    await stint.bar.getByRole('link', { name: 'You were away' }).click();
    await expect(stint.banner).toBeVisible();
    await expect(
      stint.bar.getByRole('link', { name: 'You were away' }),
    ).toBeHidden();
  });
});

test.describe('the browser was closed', () => {
  test('M6: 47 minutes end the entry at the last heartbeat', async ({
    stint,
  }) => {
    await stint.open(at('15:19'), { entries: [{ ...running, ...inAcme }] });

    await expect(stint.banner).toContainText('stopped at 14:32.');
    await expect(stint.banner).toContainText('closed for 47 min.');
    await expect(stint.row('Write proposal')).toContainText(
      'Stopped: Stint closed',
    );
    expect(await stint.entry('running')).toMatchObject({
      end: at('14:32'),
      stopReason: 'closed',
      rateCentsSnapshot: ACME_RATE,
    });
  });

  test('M6: 5 minutes keep it running', async ({ stint }) => {
    await stint.open(at('14:37'), { entries: [running] });

    await expect(stint.row('No task')).toContainText('14:00–now');
    await expect(stint.row('No task')).toContainText('0:37:');
    await expect(stint.banner).toBeHidden();
    expect(await stint.entry('running')).toMatchObject({ end: null });
  });

  test('a reload keeps the entry running, with the time it was gone', async ({
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), { entries: [running] });
    await page.clock.runFor(minutes(4));
    await stint.reload();

    await expect(stint.row('No task')).toContainText('0:36:');
    expect(await stint.entries()).toHaveLength(1);
  });

  test('a reload as the first thing after waking counts nothing', async ({
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), { entries: [running] });
    await stint.watching();
    await expect(stint.row('No task')).toContainText('Running');

    const now = await stint.now();
    await page.clock.setSystemTime(now + minutes(47));
    await stint.reload();

    await expect(stint.banner).toContainText('stopped at 14:32.');
    expectAround((await stint.entry('running')).end, at('14:32'));
  });
});

test.describe('answers', () => {
  const now = at('15:20');

  test('N1: the banner is still there after a reload', async ({ stint }) => {
    await stint.open(now, stoppedAt1432());
    await expect(stint.banner).toContainText('Computer asleep for 47 min.');
    await expect(stint.banner).toContainText('Keep adds the 47 min');
    await stint.reload();
    await expect(stint.banner).toContainText('for 47 min.');
    await expect(stint.banner.getByRole('button')).toHaveText([
      'Resume',
      'Keep the 47 min',
      'Dismiss',
    ]);
  });

  test('N2: Resume starts a new entry with the same details', async ({
    page,
    stint,
  }) => {
    await stint.open(now, stoppedAt1432());
    await stint.banner.getByRole('button', { name: 'Resume' }).click();

    await expect(stint.banner).toBeHidden();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(stint.rows).toHaveCount(2);
    await expect(stint.rows.first()).toContainText('15:20–now');

    const [stopped, resumed] = await stint.entries();
    expect(stopped).toMatchObject({ end: at('14:32'), stopReason: 'sleep' });
    expect(resumed).toMatchObject({
      ...inAcme,
      note: 'second draft',
      billable: false,
      end: null,
    });
    expectAround(resumed.start, now);
    expect((await stint.stored()).away).toBeNull();
  });

  test('N3: Keep ends the entry when the user came back, even two hours later', async ({
    page,
    stint,
  }) => {
    await stint.open(now, stoppedAt1432());
    await page.clock.runFor(minutes(120));
    await stint.banner.getByRole('button', { name: 'Keep the 47 min' }).click();

    await expect(stint.banner).toBeHidden();
    await expect(stint.row('Write proposal')).toContainText('14:00–15:19');
    await expect(stint.row('Write proposal')).toContainText('1:19:00');
    expect(await stint.entry('stopped')).toMatchObject({
      end: at('15:19'),
      rateCentsSnapshot: ACME_RATE,
    });
    expect(await stint.entries()).toHaveLength(1);
  });

  test('N4: Keep ends where a newer entry starts, which keeps running', async ({
    stint,
  }) => {
    const { entries, away } = stoppedAt1432();
    const newer = runningEntry(at('14:50'), now, { taskId: 'admin' });
    await stint.open(now, { entries: [...entries, newer], away });
    await stint.banner
      .getByRole('button', { name: 'Keep the first 18 min' })
      .click();

    await expect(stint.banner).toBeHidden();
    await expect(stint.row('Write proposal')).toContainText('14:00–14:50');
    await expect(stint.row('Admin')).toContainText('14:50–now');
    expect((await stint.entry('stopped')).end).toBe(at('14:50'));
    expect(await stint.entry('running')).toMatchObject({
      start: at('14:50'),
      end: null,
    });
  });

  test('Dismiss leaves the entry as it was stopped', async ({ stint }) => {
    await stint.open(now, stoppedAt1432());
    await stint.banner.getByRole('button', { name: 'Dismiss' }).click();
    await expect(stint.banner).toBeHidden();
    await stint.reload();

    await expect(stint.row('Write proposal')).toContainText('0:32:00');
    await expect(stint.banner).toBeHidden();
    expect((await stint.entry('stopped')).end).toBe(at('14:32'));
  });

  test('one answer counts when two tabs show the question', async ({
    context,
    stint,
  }) => {
    await stint.open(now, stoppedAt1432());
    const other = await openTab(context, { deaf: true });
    await stint.banner.getByRole('button', { name: 'Resume' }).click();
    await expect(stint.banner).toBeHidden();
    await expect(stint.rows).toHaveCount(2);
    await other.banner.getByRole('button', { name: 'Resume' }).click();
    await expect(other.page.getByRole('heading', { level: 1 })).toBeFocused();

    const entries = await stint.entries();
    expect(entries).toHaveLength(2);
    expect(entries.filter((entry) => entry.end === null)).toHaveLength(1);
  });

  test('time assigned to a project before Keep is billed at its rate', async ({
    page,
    stint,
  }) => {
    const { away } = stoppedAt1432();
    const unassigned = endedEntry('stopped', at('14:00'), at('14:32'), {
      stopReason: 'sleep',
    });
    await stint.open(now, { entries: [unassigned], away });
    await stint
      .row('No task')
      .getByRole('button', { name: /^Assign/ })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('option', { name: 'Write proposal' })
      .click();
    await expect(stint.row('Write proposal')).toBeVisible();
    await stint.banner.getByRole('button', { name: /^Keep/ }).click();

    await expect(stint.row('Write proposal')).toContainText('1:19:00');
    expect(await stint.entry('stopped')).toMatchObject({
      ...inAcme,
      end: at('15:19'),
      rateCentsSnapshot: ACME_RATE,
    });
  });

  test('Keep adds the time the button says, also when it is the first sign of a return', async ({
    page,
    stint,
  }) => {
    test.fail(
      true,
      'bug: Keep adds the time up to the press, not what it says',
    );
    await stint.open(at('14:32'), { entries: [running] });
    await stint.watching();
    await page.clock.fastForward(minutes(47));
    const keep = stint.banner.getByRole('button', { name: /^Keep the/ });
    await expect(keep).toHaveText('Keep the 47 min');

    // The window stays in view while the user reads or works somewhere else.
    await page.clock.runFor(minutes(20));
    const promised = Number((await keep.innerText()).match(/(\d+) min/)?.[1]);
    await keep.click();
    await expect(stint.banner).toBeHidden();

    const { end } = await stint.entry('running');
    expectAround(
      end,
      new Date(Date.parse(at('14:32')) + minutes(promised)).toISOString(),
    );
  });
});

test.describe('answers when Stint asks', () => {
  const now = at('15:20');

  test('N5: Keep going runs the same entry again', async ({ page, stint }) => {
    await stint.open(now, stoppedAt1432('ask'));
    await expect(stint.banner.getByRole('button')).toHaveText([
      'Keep going',
      'Resume without it',
      'Stop at 14:32',
    ]);
    await stint.banner.getByRole('button', { name: 'Keep going' }).click();

    await expect(stint.banner).toBeHidden();
    await stint.watching();
    await expect(stint.row('Write proposal')).toContainText('14:00–now');
    await expect(stint.row('Write proposal')).toContainText('1:20:');
    const entry = await stint.entry('stopped');
    expect(entry).toMatchObject({ start: at('14:00'), end: null, running: 1 });
    expect(entry).not.toHaveProperty('stopReason');
    expect(entry).not.toHaveProperty('rateCentsSnapshot');

    // It is watched again: the next sleep ends it.
    await page.clock.fastForward(minutes(30));
    await expect(stint.banner).toContainText('stopped at 15:20.');
    await expect(stint.row('Write proposal')).toContainText('14:00–15:20');
  });

  test('N5: with something newer tracked, it offers Keep instead', async ({
    stint,
  }) => {
    const { entries, ...rest } = stoppedAt1432('ask');
    const newer = endedEntry('newer', at('14:50'), at('15:10'), {
      taskId: 'admin',
    });
    await stint.open(now, { ...rest, entries: [...entries, newer] });
    await expect(stint.banner.getByRole('button')).toHaveText([
      'Resume',
      'Keep the first 18 min',
      'Dismiss',
    ]);
  });

  test('N6: closing the page without an answer counts nothing', async ({
    context,
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), {
      entries: [running],
      settings: { idleAction: 'ask' },
    });
    await stint.watching();
    await page.clock.fastForward(minutes(47));
    await expect(stint.banner).toBeVisible();
    await page.close();

    await context.clock.fastForward(minutes(180));
    const later = await openTab(context);
    await expect(later.banner).toContainText('Timer stopped at 14:32.');
    await expect(later.total).toContainText('0:32:');
    const entry = await later.entry('running');
    expectAround(entry.end, at('14:32'));
    expect(entry.rateCentsSnapshot).toBe(DEFAULT_RATE);
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    test('the first press after waking reaches the button under the finger', async ({
      page,
      stint,
    }) => {
      test.fail(true, 'bug: a new line moves the button away during the press');
      await stint.open(at('14:32'), {
        entries: [running],
        settings: { idleAction: 'ask' },
      });
      await stint.watching();
      await page.clock.fastForward(minutes(47));
      const keepGoing = stint.banner.getByRole('button', {
        name: 'Keep going',
      });
      await expect(keepGoing).toBeVisible();

      // A press takes a moment. The banner learns meanwhile how long it was.
      const box = await keepGoing.boundingBox();
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      );
      await page.mouse.down();
      await expect(stint.banner).toContainText('for 47 min.');
      await page.mouse.up();

      await expect(stint.banner).toBeHidden();
      expect((await stint.entry('running')).end).toBeNull();
    });
  });
});

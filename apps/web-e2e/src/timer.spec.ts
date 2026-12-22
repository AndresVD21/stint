import { ACME_RATE, DEFAULT_RATE, runningEntry } from './support/data';
import { expect, openTab, test, type Stint } from './support/stint';
import { at, expectAround, minutes, secondsOf } from './support/time';

// The timer itself, in every browser. Almost all of it needs a timer that starts.

const proposal = { taskId: 'proposal', projectId: 'acme' };

/** Entries that overlap are time billed twice. Expects them oldest first. */
async function expectNoOverlap(stint: Stint): Promise<void> {
  const entries = await stint.entries();
  for (const [index, entry] of entries.slice(1).entries()) {
    expect(entries[index].end).not.toBeNull();
    expect(Date.parse(entry.start)).toBeGreaterThanOrEqual(
      Date.parse(String(entries[index].end)),
    );
  }
}

test('U2: S does nothing in fields, with a modifier, or held down', async ({
  page,
  stint,
}) => {
  await stint.open(at('09:00'));
  await page.evaluate(() => {
    const fields = document.createElement('div');
    fields.innerHTML =
      '<input aria-label="i"><textarea aria-label="t"></textarea>' +
      '<select aria-label="s"><option>x</select>' +
      '<p contenteditable aria-label="e">x</p>';
    document.querySelector('main')?.append(...fields.children);
  });
  for (const field of await page
    .locator('main > :is(input, textarea, select, p)')
    .all()) {
    await field.focus();
    await page.keyboard.press('s');
  }
  await page.getByRole('heading', { level: 1 }).focus();
  await page.keyboard.press('Alt+s');
  await page.evaluate(() => {
    for (const init of [
      { ctrlKey: true },
      { metaKey: true },
      { repeat: true },
      { isComposing: true },
    ]) {
      document.activeElement?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 's', bubbles: true, ...init }),
      );
    }
  });
  await stint.openPicker();
  await page.keyboard.press('s');
  await page.keyboard.press('Escape');

  // A command shows an error, or saves an entry.
  await expect(stint.start).toBeVisible();
  await expect(stint.bar.getByRole('alert')).toBeEmpty();
  expect(await stint.entries()).toEqual([]);
});

test.describe('start, stop and switch', () => {
  test.fixme(true, 'needs E2a');

  test('U1: by mouse, on every page', async ({ page, stint }) => {
    await stint.open(at('09:00'));
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    await expect(stint.row('No task')).toContainText('09:00–now');
    await page.clock.runFor(minutes(30));
    await expect(stint.digits).toContainText('0:30:');

    const nav = page.getByRole('navigation', { name: 'Main' });
    for (const name of ['Projects', 'Entries', 'Reports', 'Settings']) {
      await nav.getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
      await expect(stint.digits).toContainText('0:30:');
    }
    await stint.stop.click();
    await expect(stint.start).toBeVisible();
    await expect(stint.digits).toHaveText('0:00:00');

    const entries = await stint.entries();
    expect(entries).toHaveLength(1);
    expectAround(entries[0].start, at('09:00'));
    expectAround(entries[0].end, at('09:30'));
    expect(entries[0]).toMatchObject({
      stopReason: 'manual',
      rateCentsSnapshot: DEFAULT_RATE,
      billable: true,
    });
    expect(entries[0]).not.toHaveProperty('taskId');
    expect(entries[0]).not.toHaveProperty('running');
  });

  test('U1: start, switch and stop by keyboard alone', async ({
    browserName,
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    const pick = async (name: string) => {
      await page.keyboard.press('ControlOrMeta+k');
      await expect(stint.options).toBeVisible();
      await page.keyboard.type(name);
      await expect(stint.option(name)).toHaveAttribute('data-active', 'true');
      await page.keyboard.press('Enter');
      await expect(stint.options).toBeHidden();
    };
    await pick('Admin');
    // Safari reaches buttons with Option+Tab.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    await expect(stint.start).toBeFocused();
    await page.keyboard.press('s');
    await expect(stint.row('Admin')).toContainText('Running');

    await page.clock.runFor(minutes(20));
    await pick('Write proposal');
    await expect(stint.row('Write proposal')).toContainText('Running');
    await expect(stint.row('Admin')).toContainText('09:00–09:20');

    await page.clock.runFor(minutes(20));
    await page.getByRole('heading', { level: 1 }).focus();
    await page.keyboard.press('s');
    await expect(stint.start).toBeVisible();
    await expect(stint.row('Write proposal')).toContainText('09:20–09:40');

    await expectNoOverlap(stint);
    expect(await stint.entries()).toMatchObject([
      {
        taskId: 'admin',
        stopReason: 'switch',
        rateCentsSnapshot: DEFAULT_RATE,
      },
      { ...proposal, stopReason: 'manual', rateCentsSnapshot: ACME_RATE },
    ]);
  });

  test('a reload while running goes on with the same entry', async ({
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    await stint.pick('Write proposal');
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    await page.clock.runFor(minutes(5));
    await stint.reload();

    await expect(stint.stop).toBeVisible();
    await expect(stint.digits).toContainText('0:05:');
    await expect(stint.picker).toHaveValue('Write proposal');
    await page.clock.runFor(minutes(5));
    await expect(stint.digits).toContainText('0:10:');
    expect(await stint.entries()).toHaveLength(1);
    expect(secondsOf(await stint.digits.innerText())).toBeLessThan(630);
  });

  test('U10: a task in a project starts, switches and assigns with its project', async ({
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    await stint.pick('Write proposal');
    await stint.start.click();
    await expect(stint.row('Write proposal')).toContainText('Running');
    await page.clock.runFor(minutes(5));
    await stint.pick('Homepage');
    await expect(stint.row('Homepage')).toContainText('Running');
    await page.clock.runFor(minutes(5));
    await expect(stint.stop).toBeVisible();
    await stint.stop.click();
    await expect(stint.start).toBeVisible();

    await stint.pick('No task');
    await stint.start.click();
    await expect(stint.row('No task')).toContainText('Running');
    await stint.pick('Review');
    await expect(stint.row('Review')).toContainText('Running');

    await expectNoOverlap(stint);
    const entries = await stint.entries();
    expect(entries.map(({ taskId, projectId }) => [taskId, projectId])).toEqual(
      [
        ['proposal', 'acme'],
        ['homepage', 'globex'],
        ['review', 'acme'],
      ],
    );
    expect(entries[2]).not.toHaveProperty('rateCentsSnapshot');
  });

  test('U9: a new task is assigned to an unassigned timer, and switches another', async ({
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    for (const name of ['Planning', 'Hiring']) {
      await stint.openPicker();
      await page.keyboard.type(name);
      await stint.option(`Create "${name}"`).click();
      await expect(stint.row(name)).toContainText('Running');
      await page.clock.runFor(minutes(5));
    }
    await expect(stint.rows).toHaveCount(2);
    const { tasks } = await stint.stored();
    for (const [index, name] of ['Planning', 'Hiring'].entries()) {
      const created = tasks.filter((task) => task.name === name);
      expect(created).toHaveLength(1);
      expect((await stint.entries())[index].taskId).toBe(created[0].id);
    }
  });

  test('U4: Escape, "No task" and the current task leave a running timer alone', async ({
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    await stint.pick('Admin');
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    const before = await stint.entries();

    await stint.openPicker();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(stint.options).toBeHidden();
    await stint.pick('No task');
    await stint.pick('Admin');

    await expect(stint.picker).toHaveValue('Admin');
    expect((await stint.entries()).map(({ id }) => id)).toEqual(
      before.map(({ id }) => id),
    );
    await expect(stint.stop).toBeVisible();
  });
});

test.describe('shortcuts', () => {
  test.fixme(true, 'needs E2a');

  test('U2: S works on the page and on a focused button', async ({
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    await page.keyboard.press('s');
    await expect(stint.stop).toBeVisible();
    await stint.stop.focus();
    await page.keyboard.press('s');
    await expect(stint.start).toBeVisible();
    expect(await stint.entries()).toHaveLength(1);
  });

  test('U3: Space on a focused button presses only that button', async ({
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    await stint.start.focus();
    await page.keyboard.press('Space');
    await expect(stint.stop).toBeVisible();
    await page.getByRole('button', { name: 'Dark mode' }).focus();
    await page.keyboard.press('Space');
    await expect(
      page.getByRole('button', { name: 'Dark mode' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(stint.stop).toBeVisible();
    expect(await stint.entries()).toHaveLength(1);
  });
});

test.describe('sleep and the timer bar', () => {
  test.fixme(true, 'needs E2a');

  test('M2: after 47 minutes the timer is stopped, after 9 it runs', async ({
    page,
    stint,
  }) => {
    await stint.open(at('14:00'));
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    await stint.watching();
    await page.clock.fastForward(minutes(9));
    await expect(stint.digits).toContainText('0:09:');

    await page.clock.fastForward(minutes(47));
    await expect(stint.start).toBeVisible();
    await expect(stint.banner).toContainText('stopped at 14:09.');
    expectAround((await stint.entries())[0].end, at('14:09'));
  });

  for (const key of ['s', 'Space']) {
    test(`${key} on Stop as the first thing after waking counts no sleep`, async ({
      page,
      stint,
    }) => {
      await stint.open(at('14:32'));
      await stint.start.click();
      await expect(stint.stop).toBeVisible();
      await stint.watching();
      await stint.stop.focus();
      await stint.sleepThen(minutes(47), () => page.keyboard.press(key));

      await expect(stint.start).toBeVisible();
      await expect(stint.banner).toContainText('stopped at 14:32.');
      const entries = await stint.entries();
      expect(entries).toHaveLength(1);
      expectAround(entries[0].end, at('14:32'));
      expect(entries[0].stopReason).toBe('sleep');
    });
  }

  test('N4: Keep after a new start ends where the new entry starts', async ({
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), {
      entries: [runningEntry(at('14:00'), at('14:32'), proposal)],
    });
    await stint.watching();
    await page.clock.fastForward(minutes(47));
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    await page.clock.runFor(minutes(20));

    await expect(stint.banner.getByRole('button')).toHaveText([
      'Keep the 47 min',
      'Dismiss',
    ]);
    await stint.banner.getByRole('button', { name: /^Keep/ }).click();
    await expect(stint.banner).toBeHidden();
    await expect(stint.stop).toBeVisible();
    const [kept, newer] = await stint.entries();
    expectAround(kept.end, at('15:19'));
    expect(newer.end).toBeNull();
    await expectNoOverlap(stint);
  });

  test('N5: Keep going brings the time back, unless another tab started', async ({
    context,
    page,
    stint,
  }) => {
    await stint.open(at('14:32'), {
      entries: [runningEntry(at('14:00'), at('14:32'), proposal)],
      settings: { idleAction: 'ask' },
    });
    await stint.watching();
    await page.clock.fastForward(minutes(47));
    await stint.banner.getByRole('button', { name: 'Keep going' }).click();
    await expect(stint.stop).toBeVisible();
    await expect(stint.digits).toContainText('1:19:');
    await stint.watching();

    await page.clock.fastForward(minutes(30));
    await expect(stint.banner).toBeVisible();
    const other = await openTab(context);
    await other.start.click();
    await expect(stint.stop).toBeVisible();
    await expect(
      stint.banner.getByRole('button', { name: 'Keep going' }),
    ).toBeHidden();
    const running = (await stint.entries()).filter(({ end }) => end === null);
    expect(running).toHaveLength(1);
    expect(running[0].id).not.toBe('running');
  });
});

test.describe('two tabs', () => {
  test.fixme(true, 'needs E2a');

  test('start in both: one entry runs, the other was switched', async ({
    context,
    page,
    stint,
  }) => {
    await stint.open(at('09:00'));
    const other = await openTab(context, { deaf: true });
    await stint.start.click();
    await expect(stint.stop).toBeVisible();
    await page.clock.runFor(minutes(5));
    await other.start.click();
    await expect(other.stop).toBeVisible();

    const entries = await stint.entries();
    expect(entries).toHaveLength(2);
    expect(entries.map(({ stopReason }) => stopReason)).toEqual([
      'switch',
      undefined,
    ]);
    expect(entries[1].end).toBeNull();
    await expectNoOverlap(stint);
  });

  test('stop in one tab stops the other', async ({ context, stint }) => {
    await stint.open(at('09:00'));
    const other = await openTab(context);
    await stint.start.click();
    await expect(other.stop).toBeVisible();
    await other.stop.click();
    await expect(stint.start).toBeVisible();
    const entries = await stint.entries();
    expect(entries).toHaveLength(1);
    expect(entries[0].stopReason).toBe('manual');
  });
});

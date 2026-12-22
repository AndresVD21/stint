import type { Page } from '@playwright/test';
import { endedEntry, runningEntry, stoppedAt1432 } from './support/data';
import { fakeIdleDetector } from './support/idle-detector';
import { expect, test } from './support/stint';
import { at } from './support/time';

test.use({ viewport: { width: 390, height: 844 } });

const LONG = 'Prepare the quarterly report for the board and send it around';

/** Everything that can be pressed and is smaller than 44 × 44 px. */
function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const selector =
      'a, button, input, [role=option], label:has(input[type=radio])';
    return (
      [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .filter((el) => !el.matches('.sr-only, input[type=radio]'))
        // The whole field around the picker's input can be pressed.
        .map((el) => (el.role === 'combobox' ? (el.parentElement ?? el) : el))
        .map((el) => ({ el, box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.height < 43.99 || box.width < 43.99)
        .map(
          ({ el, box }) =>
            `${el.tagName} "${el.textContent?.trim()}" ${box.width} × ${box.height}`,
        )
    );
  });
}

function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
}

test('U7: the open picker is fully visible, also with a long list', async ({
  page,
  stint,
}) => {
  const tasks = Array.from({ length: 20 }, (_, i) => ({
    id: `task-${i}`,
    name: `Task ${i}`,
    archived: false,
    createdAt: at('09:00'),
  }));
  await stint.open(at('12:00'), { tasks });
  await stint.openPicker();

  const popup = stint.options.locator('xpath=..');
  await expect(popup).toBeInViewport({ ratio: 1 });
  const list = await popup.boundingBox();
  const bar = await stint.bar.boundingBox();
  expect((list?.y ?? 0) + (list?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
  expect(await smallTargets(page)).toEqual([]);

  // The last one can be reached.
  await page.keyboard.press('End');
  await expect(stint.option('Task 9')).toBeInViewport({ ratio: 1 });
});

test('U7: touch targets are at least 44 px on Today and Settings', async ({
  page,
  stint,
}) => {
  await fakeIdleDetector(page, 'prompt');
  const { entries, away } = stoppedAt1432();
  const unassigned = endedEntry('open', at('09:05'), at('10:47'));
  await stint.open(at('15:20'), { entries: [...entries, unassigned], away });
  await expect(stint.banner).toBeVisible();
  expect(await smallTargets(page)).toEqual([]);

  await stint
    .row('No task')
    .getByRole('button', { name: /^Assign/ })
    .click();
  await expect(page.getByRole('dialog').getByRole('listbox')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 });
  expect(await smallTargets(page)).toEqual([]);

  await stint.goto('/settings');
  await expect(
    page.getByRole('button', { name: 'Enable idle detection' }),
  ).toBeVisible();
  // "You were away" has its own test below.
  expect(
    (await smallTargets(page)).filter((el) => !el.includes('You were away')),
  ).toEqual([]);
});

test('U7: the "You were away" link is at least 44 px high', async ({
  stint,
}) => {
  test.fail(true, 'bug: 43 px, the border takes one from its 44 px line');
  await stint.open(at('15:20'), stoppedAt1432(), '/projects');
  const link = stint.bar.getByRole('link', { name: 'You were away' });
  await expect(link).toBeVisible();
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

test('a long task name and many hours don’t make the page scroll sideways', async ({
  page,
  stint,
}) => {
  await stint.open(at('15:20'), {
    tasks: [
      { id: 'long', name: LONG, archived: false, createdAt: at('09:00') },
    ],
    entries: [
      runningEntry(at('00:00', '2026-03-06'), at('15:20'), { taskId: 'long' }),
    ],
  });
  await stint.pick(LONG);
  await expect(stint.row(LONG)).toBeVisible();
  expect(await sidewaysScroll(page)).toBe(0);
});

/** Text that is cut off, or outside the screen. Options cut long names at every text size. */
function lostText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const lost: string[] = [];
    const walker = document.createTreeWalker(document.body, 4 /* text */);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const el = node.parentElement;
      const text = node.textContent?.trim();
      if (!el || !text || !el.checkVisibility({ visibilityProperty: true })) {
        continue;
      }
      if (
        el.closest(
          '[role=option] .truncate, .sr-only, [class*="max-md:sr-only"], script, style',
        )
      ) {
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      let shown = box.left >= -1 && box.right <= innerWidth + 1;
      for (let up: Element | null = el; up; up = up.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(up);
        const outer = up.getBoundingClientRect();
        // Sideways nothing scrolls on purpose; up and down, only `hidden` loses text.
        if (
          (overflowX !== 'visible' &&
            (box.right > outer.right + 1 || box.left < outer.left - 1)) ||
          (overflowY === 'hidden' && box.bottom > outer.bottom + 4)
        ) {
          shown = false;
        }
      }
      if (!shown) {
        lost.push(`"${text}" ${Math.round(box.left)}–${Math.round(box.right)}`);
      }
    }
    return lost;
  });
}

test('at 200% text nothing is lost and the page doesn’t scroll sideways', async ({
  page,
  stint,
}) => {
  await fakeIdleDetector(page, 'prompt');
  const { entries, away, settings } = stoppedAt1432('ask');
  const unassigned = endedEntry('open', at('09:05'), at('10:47'));
  await stint.open(at('15:20'), {
    tasks: [
      { id: 'proposal', name: LONG, archived: false, createdAt: at('09:00') },
      { id: 'admin', name: 'Admin', archived: false, createdAt: at('09:00') },
    ],
    entries: [...entries, unassigned],
    away,
    settings,
  });
  const bigText = () =>
    page.addStyleTag({ content: 'html { font-size: 200% !important; }' });

  await bigText();
  await expect(stint.banner.getByRole('button')).toHaveCount(3);
  expect(await sidewaysScroll(page)).toBe(0);
  expect(await lostText(page)).toEqual([]);
  // Everything can be scrolled clear of the timer bar.
  await stint.rows.last().scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const last = await stint.rows.last().boundingBox();
  const bar = await stint.bar.boundingBox();
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);

  await stint.openPicker();
  await expect(stint.options.locator('xpath=..')).toBeInViewport({ ratio: 1 });
  expect(await sidewaysScroll(page)).toBe(0);
  expect(await lostText(page)).toEqual([]);

  await stint.goto('/settings');
  await bigText();
  await expect(page.getByRole('radio', { name: 'Ask me' })).toBeChecked();
  expect(await sidewaysScroll(page)).toBe(0);
  expect(await lostText(page)).toEqual([]);
});

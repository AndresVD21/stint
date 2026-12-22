import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { endedEntry, runningEntry, stoppedAt1432 } from './support/data';
import { fakeIdleDetector } from './support/idle-detector';
import { expect, test } from './support/stint';
import { at } from './support/time';

// U8: axe, in light and dark.

async function expectNoViolations(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const found = violations.flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id}: ${node.target.join(' ')}`),
  );
  expect(found).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`axe, ${colorScheme}`, () => {
    test.use({ colorScheme });

    test('Today, empty', async ({ page, stint }) => {
      await stint.open(at('12:00'));
      await expect(page.locator('html')).toHaveAttribute(
        'data-theme',
        colorScheme,
      );
      await expect(page.getByText('Nothing tracked today')).toBeVisible();
      await expectNoViolations(page);
    });

    test('Today, a running entry and the idle prompt', async ({
      page,
      stint,
    }) => {
      await fakeIdleDetector(page, 'prompt');
      await stint.open(at('14:32'), {
        entries: [
          endedEntry('general', at('08:40'), at('09:05'), { taskId: 'admin' }),
          runningEntry(at('14:00'), at('14:32')),
        ],
      });
      await expect(stint.row('No task')).toContainText('Running');
      await expect(
        page.getByRole('region', { name: 'Idle detection' }),
      ).toBeVisible();
      await expectNoViolations(page);
    });

    for (const action of ['stop', 'ask'] as const) {
      test(`Today, the banner in ${action} mode`, async ({ page, stint }) => {
        await stint.open(at('15:20'), stoppedAt1432(action));
        await expect(stint.banner).toBeVisible();
        await expectNoViolations(page);
      });
    }

    test('Today, the open picker', async ({ page, stint }) => {
      await stint.open(at('12:00'));
      await stint.openPicker();
      await expectNoViolations(page);
      await stint.picker.fill('nothing like this');
      await expect(page.getByText('No tasks match')).toBeVisible();
      await expectNoViolations(page);
    });

    test('Today, the open Assign dialog', async ({ page, stint }) => {
      await stint.open(at('12:00'), {
        entries: [endedEntry('open', at('09:05'), at('10:47'))],
      });
      await stint
        .row('No task')
        .getByRole('button', { name: /^Assign/ })
        .click();
      await expect(page.getByRole('dialog').getByRole('listbox')).toBeVisible();
      await expectNoViolations(page);
    });

    test('Settings, also with an error', async ({ page, stint }) => {
      await stint.open(at('15:20'), stoppedAt1432(), '/settings');
      const field = page.getByRole('textbox', { name: 'Stop after' });
      await expect(field).toBeVisible();
      await expectNoViolations(page);
      await field.fill('61');
      await field.press('Enter');
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      await expectNoViolations(page);
    });

    test('Today, the timer bar while it runs', async ({ page, stint }) => {
      test.fixme(true, 'needs E2a');
      await stint.open(at('12:00'));
      await stint.start.click();
      await expect(stint.stop).toBeVisible();
      await expectNoViolations(page);
    });
  });
}

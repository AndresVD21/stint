import { expect, test } from './support/stint';
import { at } from './support/time';

test.beforeEach(({ stint }) => stint.open(at('12:00'), {}, '/settings'));

test('U6: rejects 1, 61 and 2.5 minutes with a message', async ({
  page,
  stint,
}) => {
  const field = page.getByRole('textbox', { name: 'Stop after' });
  await expect(field).toHaveValue('10');

  for (const wrong of ['1', '61', '2.5']) {
    await field.fill(wrong);
    await field.press('Enter');
    await expect(field).toHaveAccessibleDescription(
      /Enter a whole number from 2 to 60\. Still using 10 minutes\./,
    );
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toHaveValue(wrong);
    await field.fill('10');
    await expect(field).not.toHaveAttribute('aria-invalid');
  }
  expect((await stint.stored()).settings.idleThresholdMinutes).toBe(10);
});

test('U6: a new threshold and action survive a reload', async ({
  page,
  stint,
}) => {
  const field = page.getByRole('textbox', { name: 'Stop after' });
  await field.fill('60');
  await field.blur();
  await page.getByRole('radio', { name: 'Ask me' }).check();
  await expect
    .poll(async () => (await stint.stored()).settings)
    .toMatchObject({ idleThresholdMinutes: 60, idleAction: 'ask' });

  await stint.reload();
  await expect(field).toHaveValue('60');
  await expect(page.getByRole('radio', { name: 'Ask me' })).toBeChecked();
});

import { expect, test } from '@playwright/test';

test('opens on Today with the timer bar visible', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Today');
  await expect(page.getByRole('region', { name: 'Timer' })).toBeVisible();
});

test('navigates between lazy-loaded pages', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });

  for (const name of ['Projects', 'Entries', 'Reports']) {
    await nav.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(nav.getByRole('link', { name })).toHaveAttribute(
      'aria-current',
      'page',
    );
  }
});

test('remembers the chosen theme', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = String(await html.getAttribute('data-theme'));

  await page.getByRole('button', { name: 'Dark mode' }).click();
  await expect(html).not.toHaveAttribute('data-theme', before);
  const after = String(await html.getAttribute('data-theme'));

  await page.reload();
  await expect(html).toHaveAttribute('data-theme', after);
});

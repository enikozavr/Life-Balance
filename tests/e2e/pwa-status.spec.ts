import { test, expect } from '@playwright/test';

test('shows offline status and clears it when connection returns', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();

  await page.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(page.locator('.app-status-banner')).toContainText('Немає з’єднання');

  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect(page.locator('.app-status-banner')).toHaveCount(0);
});

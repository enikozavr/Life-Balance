import { test, expect } from '@playwright/test';

test('dashboard life-area bar expands to show its score history', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();
  await page.getByRole('button', { name: 'Колесо' }).click();
  const score = page.getByRole('slider', { name: 'Оцінка: Здоров’я і фізичний стан' }).first();
  await score.focus();
  await score.press('Home');
  for (let i = 0; i < 8; i++) await score.press('ArrowRight');
  await expect(score).toHaveValue('8');
  await page.getByRole('button', { name: 'Зберегти оцінювання' }).click();
  await page.getByRole('button', { name: 'Головна' }).click();
  const bar = page.locator('.category-bar-button').first();
  await expect(bar).toContainText('Здоров’я і фізичний стан');
  await expect(bar).toContainText('8%');
  await bar.click();
  const details = page.locator('.category-detail').first();
  await expect(bar).toHaveAttribute('aria-expanded', 'true');
  await expect(details).toBeVisible();
  await expect(details.getByText('Динаміка оцінки')).toBeVisible();
  await expect(details.locator('.category-history-chart')).toBeVisible();
  await bar.click();
  await expect(bar).toHaveAttribute('aria-expanded', 'false');
  await expect(details).toBeHidden();
});

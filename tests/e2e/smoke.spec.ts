import { test, expect } from '@playwright/test';

test('dashboard category bars expand to show assessment history', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();
  await page.getByRole('button', { name: 'Колесо' }).click();
  const firstScore = page.getByRole('slider', { name: 'Оцінка: Здоров’я і фізичний стан' });
  await firstScore.fill('8');
  await page.getByRole('button', { name: 'Зберегти оцінювання' }).click();
  await page.getByRole('button', { name: 'Головна' }).click();
  const categoryBar = page.locator('.category-bar-button').first();
  await expect(categoryBar).toContainText('Здоров’я і фізичний стан');
  await expect(categoryBar).toContainText('8/10');
  await categoryBar.click();
  const details = page.locator('.category-detail').first();
  await expect(details).toBeVisible();
  await expect(details.getByText('Динаміка оцінки')).toBeVisible();
  await expect(details.locator('.category-history-chart')).toBeVisible();
  await categoryBar.click();
  await expect(details).toBeHidden();
});

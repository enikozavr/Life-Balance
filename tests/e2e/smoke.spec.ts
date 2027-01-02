import { test, expect } from '@playwright/test';

test('loads the dashboard and opens the Wheel and Settings', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Почни з розуміння себе.' })).toBeVisible();

  await page.getByRole('button', { name: 'Колесо' }).click();
  await expect(page.getByRole('heading', { name: 'Оціни сфери життя' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Оцінка: Здоров’я і фізичний стан' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Головна' }).click();
  await expect(page.getByRole('heading', { name: 'Почни з розуміння себе.' })).toBeVisible();
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await expect(page.getByRole('heading', { name: 'Налаштування' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Тема оформлення' })).toBeVisible();
});

import { test, expect } from '@playwright/test';

test('creates and edits a habit schedule', async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(7000);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();

  await page.getByRole('button', { name: 'Звички', exact: true }).click();
  await page.getByRole('button', { name: 'Додати звичку' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Назва').fill('Читати 10 хвилин');
  await page.getByLabel('Частота').selectOption('several-weekly');
  await expect(page.getByLabel('Пн')).toBeChecked();
  await expect(page.getByLabel('Ср')).toBeChecked();
  await expect(page.getByLabel('Пт')).toBeChecked();
  await page.getByLabel('Час нагадування').fill('08:30');
  await page.getByRole('button', { name: 'Зберегти звичку' }).click();

  const habitCard = page.locator('.data-card').filter({ hasText: 'Читати 10 хвилин' });
  await expect(habitCard).toBeVisible();
  await habitCard.getByRole('button', { name: 'Редагувати звичку' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel('Частота')).toHaveValue('several-weekly');
  await expect(page.getByLabel('Час нагадування')).toHaveValue('08:30');
  await page.getByLabel('Частота').selectOption('weekly');
  await page.getByLabel('Пн').uncheck();
  await page.getByLabel('Вт').check();
  await page.getByRole('button', { name: 'Зберегти звичку' }).click();

  await habitCard.getByRole('button', { name: 'Редагувати звичку' }).click();
  await expect(page.getByLabel('Частота')).toHaveValue('weekly');
  await expect(page.getByLabel('Вт')).toBeChecked();
  await expect(page.getByLabel('Пн')).not.toBeChecked();
});

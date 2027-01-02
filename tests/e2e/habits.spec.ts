import { test, expect } from '@playwright/test';

test('creates and edits a habit schedule', async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(7000);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();

  await page.getByRole('button', { name: 'Звички', exact: true }).click();
  await page.getByRole('button', { name: 'Додати звичку' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const habitModal = page.getByRole('dialog');
  expect(await habitModal.evaluate(element => getComputedStyle(element).overflowY)).toBe('auto');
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


test('shows a monthly habit calendar and allows correcting a completion', async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(7000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Звички', exact: true }).click();
  await page.getByRole('button', { name: 'Додати звичку' }).click();
  await page.getByLabel('Назва').fill('Щоденна прогулянка');
  await page.getByLabel('Початок').fill(new Date().toISOString().slice(0, 10));
  await page.getByLabel('Частота').selectOption('daily');
  await page.getByRole('button', { name: 'Зберегти звичку' }).click();

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  const habitCard = page.locator('.habit-data-card').filter({ hasText: 'Щоденна прогулянка' });
  await expect(habitCard).toBeVisible();
  await habitCard.getByRole('button', { name: 'Відмітити виконання' }).click();
  await habitCard.getByRole('button', { name: 'Історія виконання' }).click();
  await expect(habitCard.locator('.habit-calendar')).toBeVisible();
  const todayButton = habitCard.getByRole('button', { name: `${todayKey}, виконано` });
  await expect(todayButton).toHaveClass(/is-done/);
  await todayButton.click();
  await expect(habitCard.getByRole('button', { name: `${todayKey}, заплановано` })).toHaveClass(/is-planned/);
});

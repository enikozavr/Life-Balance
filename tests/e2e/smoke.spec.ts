import { test, expect } from '@playwright/test';

test('loads the dashboard and opens the Wheel and Settings', async ({ page }) => {
  test.setTimeout(60000);
  page.setDefaultTimeout(5000);
  page.on('pageerror', error => console.log('[browser pageerror]', error.stack ?? error.message));
  page.on('console', message => console.log(`[browser console ${message.type()}]`, message.text()));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();

  await page.getByRole('button', { name: 'Колесо' }).click();
  await expect(page.getByRole('heading', { name: 'Оціни сфери життя' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Оцінка: Здоров’я і фізичний стан' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Головна' }).click();
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await expect(page.getByRole('heading', { name: 'Налаштування' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Режим оформлення' })).toBeVisible();

  const firstCategoryRow = page.locator('.reorder-row').first();
  await expect(firstCategoryRow).toContainText('Здоров’я і фізичний стан');
  await firstCategoryRow.locator('button[aria-label^="Редагувати "]').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel('Власний колір сфери')).toBeVisible();
  await page.getByRole('button', { name: 'Колір #FF9F1C' }).click();
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await page.waitForTimeout(500);
  console.log('[category save status]', await page.getByRole('status').textContent().catch(() => 'no status'));
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: 'Головна' }).click();
  await expect(page.locator('.category-row-inline').first().locator('.category-meter')).toBeVisible();

  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await page.getByRole('button', { name: 'Додати ціль' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Назва цілі').fill('Тестова ціль на кілька днів');
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  await page.getByLabel('Початок періоду').fill(dateValue(start));
  await page.getByLabel('Кінець періоду').fill(dateValue(end));
  await page.getByRole('button', { name: 'Зберегти ціль' }).click();
  await expect(page.locator('.goal-title-toggle', { hasText: 'Тестова ціль на кілька днів' })).toBeVisible();
  await page.getByRole('button', { name: 'Виконано сьогодні' }).click();
  await expect(page.locator('.goal-compact-header').getByRole('button', { name: 'Виконано' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await expect(page.locator('.goal-compact-header').getByRole('button', { name: 'Виконано' })).toBeVisible();
});

test('keeps button feedback brief and disables it for reduced motion', async ({ page }) => {
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Колесо' });
  const transitionDuration = () => button.evaluate(element =>
    Math.max(...getComputedStyle(element).transitionDuration.split(',').map(duration => {
      const value = Number.parseFloat(duration);
      return duration.trim().endsWith('ms') ? value / 1000 : value;
    }))
  );

  expect(await transitionDuration()).toBeLessThanOrEqual(0.2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await transitionDuration()).toBe(0);
});

test('dashboard excludes duplicate assessment summaries and wheel', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Середня оцінка', { exact: true })).toBeHidden();
  await expect(page.getByText('Баланс', { exact: true })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Колесо життя' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Динаміка оцінювань' })).toBeHidden();
});

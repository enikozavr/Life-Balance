import { test, expect } from '@playwright/test';

test('dashboard category bars expand to show assessment history', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();
  await page.getByRole('button', { name: 'Колесо' }).click();
  const firstScore = page.getByRole('slider', { name: 'Оцінка: Здоров’я і фізичний стан' });
  await firstScore.focus();
  for (let i = 0; i < 3; i++) await firstScore.press('ArrowRight');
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

  await page.getByRole('button', { name: 'Цілі' }).click();
  await page.getByRole('button', { name: 'Додати ціль' }).click();
  await page.getByLabel('Назва цілі').fill('Тестова ціль на кілька днів');
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  await page.getByLabel('Початок періоду').fill(dateValue(start));
  await page.getByLabel('Кінець періоду').fill(dateValue(end));
  await page.getByRole('button', { name: 'Зберегти ціль' }).click();
  const compactGoal = page.locator('.goal-title-toggle').filter({ hasText: 'Тестова ціль на кілька днів' });
  await expect(compactGoal).toBeVisible();
  await page.getByRole('button', { name: 'Виконано сьогодні' }).click();
  await expect(page.locator('.goal-compact-header').getByRole('button', { name: 'Виконано' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Цілі' }).click();
  await expect(page.locator('.goal-compact-header').getByRole('button', { name: 'Виконано' })).toBeVisible();
}

import { test, expect } from '@playwright/test';

test('shows analytics sections and period controls without sample data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Аналітика' }).click();

  await expect(page.getByRole('heading', { name: 'Аналітика' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Тиждень' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Стан цілей' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Рух цілей' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Історія прогресу цілей' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Що відбувається' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Звички окремо' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Зміни сфер' })).toBeVisible();

  await page.getByRole('button', { name: 'Квартал' }).click();
  await expect(page.getByRole('button', { name: 'Квартал' })).toHaveClass(/selected/);
  await page.getByRole('button', { name: 'Увесь час' }).click();
  await expect(page.getByRole('button', { name: 'Увесь час' })).toHaveClass(/selected/);
  await expect(page.getByRole('heading', { name: 'Порівняння з попереднім періодом' })).toBeHidden();
});


test('records goal completion in analytics history', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await page.getByRole('button', { name: /Додати ціль/ }).click();
  await page.getByLabel('Назва цілі').fill('E2E completion goal');
  await page.getByRole('button', { name: 'Зберегти ціль' }).click();
  await page.getByRole('button', { name: 'E2E completion goal' }).click();
  await page.getByRole('button', { name: 'Оновити прогрес' }).click();
  await page.locator('.app-dialog textarea').fill('100');
  await page.getByRole('button', { name: 'Підтвердити' }).click();
  await page.getByRole('button', { name: 'Аналітика' }).click();
  const movement = page.locator('.analytics-goal-movement .goal-movement-grid');
  await expect(movement.locator('strong').first()).toHaveText('1');
});

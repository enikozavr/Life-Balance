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

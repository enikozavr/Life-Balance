import { test, expect } from '@playwright/test';

test('shows local storage usage and persistent-storage status', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await expect(page.getByRole('heading', { name: 'Локальне сховище' })).toBeVisible();
  await expect(page.getByText('Постійне зберігання')).toBeVisible();
  await expect(page.getByText('Використано')).toBeVisible();
  await page.getByRole('button', { name: 'Запросити захист локальних даних' }).click();
  await expect(page.getByRole('heading', { name: 'Локальне сховище' })).toBeVisible();
});

test('offers a guarded option to delete all local app data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  const deleteButton = page.getByRole('button', { name: 'Видалити всі дані' });
  await expect(deleteButton).toBeVisible();
  page.on('dialog', async dialog => {
    expect(dialog.type()).toBe('confirm');
    expect(dialog.message()).toContain('ВСІ дані Life Balance');
    await dialog.dismiss();
  });
  await deleteButton.click();
  await expect(deleteButton).toBeVisible();
});


test('allows choosing a separate home-screen icon color', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  const violet = page.getByRole('button', { name: 'Іконка: Фіолетовий' });
  await expect(violet).toBeVisible();
  await violet.click();
  await expect(violet).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Обрано: Фіолетовий').last()).toBeVisible();
  await expect(page.getByText(/Щоб оновити вже встановлену іконку/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('life-balance-icon-color'))).toBe('violet');
});

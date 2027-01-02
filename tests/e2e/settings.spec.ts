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

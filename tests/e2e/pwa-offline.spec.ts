import { test, expect } from '@playwright/test';

test('production PWA opens offline and keeps local data after reload', async ({ page, context }) => {
  test.setTimeout(60000);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible();

  await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) throw new Error('Service Worker is not supported');
    await navigator.serviceWorker.ready;
  });
  // The first visit installs the worker; a second navigation is needed before
  // the page is controlled when clientsClaim is not enabled.
  await page.reload();
  await page.evaluate(() => {
    if (!navigator.serviceWorker.controller) throw new Error('Service Worker did not control the reloaded page');
  });

  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await page.getByRole('button', { name: 'Додати ціль' }).click();
  await page.getByLabel('Назва цілі').fill('Офлайн-перевірка даних');
  const start = new Date();
  const end = new Date(start);
  end.setDate(end.getDate() + 3);
  const dateValue = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  await page.getByLabel('Початок періоду').fill(dateValue(start));
  await page.getByLabel('Кінець періоду').fill(dateValue(end));
  await page.getByRole('button', { name: 'Зберегти ціль' }).click();
  await expect(page.locator('.goal-title-toggle', { hasText: 'Офлайн-перевірка даних' })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Сфери життя' })).toBeVisible({ timeout: 15000 });
  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await expect(page.locator('.goal-title-toggle', { hasText: 'Офлайн-перевірка даних' })).toBeVisible();
  await expect(page.locator('.app-status-banner')).toContainText('Немає з’єднання');
});

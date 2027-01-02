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
  await expect(page.getByRole('heading', { name: 'Динаміка оцінювань' })).toBeVisible();
  const insightItem = page.locator('.analytics-insight-item').first();
  await expect(insightItem).toBeVisible();
  expect(await insightItem.evaluate(element => getComputedStyle(element).fontSize)).toBe('15px');
  const getBlockOrder = () => page.locator('.analytics-draggable-block').evaluateAll(elements =>
    elements.slice()
      .sort((a, b) => Number(getComputedStyle(a).order) - Number(getComputedStyle(b).order))
      .map(element => (element as HTMLElement).dataset.analyticsBlock)
  );
  const initialBlockOrder = await getBlockOrder();
  await page.locator('[data-analytics-block="activity-calendar"] .analytics-block-grip')
    .dragTo(page.locator('[data-analytics-block="goal-summary"] .analytics-block-grip'));
  const reorderedBlockOrder=[...initialBlockOrder];
  reorderedBlockOrder.splice(reorderedBlockOrder.indexOf('activity-calendar'),1);
  reorderedBlockOrder.splice(reorderedBlockOrder.indexOf('goal-summary'),0,'activity-calendar');
  await expect.poll(getBlockOrder).toEqual(reorderedBlockOrder);
  await page.reload();
  await page.getByRole('button', { name: 'Аналітика' }).click();
  await expect.poll(getBlockOrder).toEqual(reorderedBlockOrder);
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


test('shows a monthly activity calendar with day details and month navigation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Аналітика' }).click();
  await expect(page.getByRole('heading', { name: 'Календар активності' })).toBeVisible();
  await expect(page.getByText('Пн', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Попередній місяць' })).toBeEnabled();
  const month = page.locator('.activity-month-nav strong');
  const currentMonth = await month.textContent();
  await page.getByRole('button', { name: 'Попередній місяць' }).click();
  await expect(month).not.toHaveText(currentMonth ?? '');
  await expect(page.getByRole('button', { name: 'Наступний місяць' })).toBeEnabled();
  await page.getByRole('button', { name: 'Наступний місяць' }).click();
  await expect(month).toHaveText(currentMonth ?? '');
  await expect(page.locator('.activity-day-detail')).toBeVisible();
});

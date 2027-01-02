import { createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';

function makeBackup() {
  const payload = {
    format: 'life-balance-backup',
    version: 1,
    createdAt: new Date().toISOString(),
    data: {
      categories: [{ id: 'imported-category', name: 'Тестова сфера', description: '', color: '#579bd1', sortOrder: 0, archived: false }],
      wheelAssessments: [],
      goals: [],
      goalProgressHistory: [],
      habits: [],
      habitCompletions: [],
      journalEntries: [],
      settings: [],
      backupHistory: [],
      schemaMetadata: [],
    },
  };
  const checksum = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  return JSON.stringify({ ...payload, checksum });
}

test('creates a checkpoint before import and restores the previous data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();

  await page.locator('input[type="file"]').setInputFiles({
    name: 'life-balance-test-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(makeBackup()),
  });
  await expect(page.getByRole('heading', { name: 'Відновлення даних' })).toBeVisible();
  await page.getByRole('button', { name: 'Підтвердити' }).click();
  await expect(page.getByRole('status')).toContainText('Дані відновлено.');
  await expect(page.getByText('Тестова сфера', { exact: true })).toBeVisible();

  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Відновити контрольну копію перед імпортом' }).click();
  await expect(page.getByRole('status')).toContainText('Контрольну копію відновлено.');
  await expect(page.getByText('Здоров’я і фізичний стан', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Тестова сфера', { exact: true })).toHaveCount(0);
});

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { decryptBackupEnvelope } from '../../src/services/backup';

const exportPassword = 'backup password for tests';

async function prepareExport(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Підготувати резервну копію' }).click();
  await page.getByLabel('Пароль', { exact: true }).fill(exportPassword);
  await page.getByLabel('Підтвердження пароля').fill(exportPassword);
  await page.getByRole('button', { name: 'Зашифрувати' }).click();
}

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


test('merge import keeps existing categories and adds imported categories', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: 'life-balance-merge-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(makeBackup()),
  });
  await expect(page.getByRole('heading', { name: 'Відновлення даних' })).toBeVisible();
  await page.locator('select').last().selectOption('merge');
  await page.getByRole('button', { name: 'Підтвердити' }).click();
  await expect(page.getByRole('status')).toContainText('Дані відновлено.');
  await expect(page.getByText('Тестова сфера', { exact: true })).toBeVisible();
  await expect(page.getByText('Здоров’я і фізичний стан', { exact: true }).first()).toBeVisible();
});

test('rejects a corrupted backup without changing existing data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await page.getByRole('button', { name: 'Додати ціль' }).click();
  await page.getByLabel('Назва цілі').fill('Залишити на місці');
  await page.getByRole('button', { name: 'Зберегти ціль' }).click();
  await page.getByRole('button', { name: 'Головна' }).click();
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();

  const corrupted = JSON.parse(makeBackup());
  corrupted.data.categories[0].name = 'Підмінена сфера';
  await page.locator('input[type="file"]').setInputFiles({
    name: 'corrupted-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(corrupted)),
  });

  await expect(page.getByRole('status')).toContainText('Контрольна сума не збігається.');
  await expect(page.getByRole('heading', { name: 'Відновлення даних' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Цілі', exact: true }).click();
  await expect(page.locator('.goal-title-toggle', { hasText: 'Залишити на місці' })).toBeVisible();
  await expect(page.getByText('Підмінена сфера', { exact: true })).toHaveCount(0);
});

test('exports a complete backup through the native share-sheet integration', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (data: ShareData) => {
        const file = data.files?.[0];
        (window as any).__sharedBackup = file
          ? { name: file.name, content: await file.text() }
          : null;
      },
    });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await prepareExport(page);
  await expect(page.getByRole('button', { name: 'Зберегти файл' })).toBeVisible();
  await page.getByRole('button', { name: 'Зберегти файл' }).click();
  await expect(page.getByRole('status')).toContainText('Резервну копію передано в меню поширення.');
  const shared = await page.evaluate(() => (window as any).__sharedBackup);
  expect(shared.name).toMatch(/^life-balance-backup-\d{4}-\d{2}-\d{2}\.lbbackup$/);
  const encrypted = JSON.parse(shared.content);
  expect(encrypted).toMatchObject({
    format: 'life-balance-backup-encrypted',
    version: 1,
    kdf: 'PBKDF2',
    hash: 'SHA-256',
    cipher: 'AES-GCM',
  });
  expect(shared.content).not.toContain('Тестова сфера');
  const backup = await decryptBackupEnvelope(encrypted, exportPassword);
  expect(backup).toMatchObject({ format: 'life-balance-backup', version: 1 });
  expect(backup.checksum).toMatch(/^[a-f0-9]{64}$/);
  expect(backup.data.categories.length).toBeGreaterThan(0);
});

test('keeps the prepared backup available when the user cancels the iOS share sheet', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => { throw new DOMException('Share cancelled', 'AbortError'); },
    });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await prepareExport(page);
  await page.getByRole('button', { name: 'Зберегти файл' }).click();
  await expect(page.getByRole('status')).toContainText('Збереження скасовано.');
  await expect(page.getByRole('button', { name: 'Зберегти файл' })).toBeVisible();
});

test('falls back to an encrypted backup download when native file sharing is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  const downloadPromise = page.waitForEvent('download');
  await prepareExport(page);
  await page.getByRole('button', { name: 'Зберегти файл' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^life-balance-backup-\d{4}-\d{2}-\d{2}\.lbbackup$/);
});

test('enables automatic daily backups and downloads an encrypted file', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await page.getByRole('button', { name: 'Увімкнути щоденне копіювання' }).click();
  await page.getByLabel('Пароль', { exact: true }).fill(exportPassword);
  await page.getByLabel('Підтвердження пароля').fill(exportPassword);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Увімкнути', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^life-balance-backup-\d{4}-\d{2}-\d{2}\.lbbackup$/);

  const path = await download.path();
  expect(path).toBeTruthy();
  const encrypted = JSON.parse(await readFile(path!, 'utf8'));
  expect(encrypted.format).toBe('life-balance-backup-encrypted');
  const backup = await decryptBackupEnvelope(encrypted, exportPassword);
  expect(backup.data.categories.length).toBeGreaterThan(0);

  const storedCredential = await page.evaluate(() => new Promise<{
    extractable: boolean;
    keyUsages: string[];
    passwordStored: boolean;
    lastBackupDate: string | null;
  }>((resolve, reject) => {
    const request = indexedDB.open('life-balance-auto-backup');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('credentials', 'readonly');
      const get = transaction.objectStore('credentials').get('daily');
      let credential: { key: CryptoKey; password?: string; lastBackupDate?: string } | undefined;
      get.onsuccess = () => { credential = get.result; };
      transaction.oncomplete = () => {
        database.close();
        if (!credential) {
          reject(new Error('Automatic backup key was not persisted.'));
          return;
        }
        resolve({
          extractable: credential.key.extractable,
          keyUsages: credential.key.usages,
          passwordStored: typeof credential.password === 'string',
          lastBackupDate: credential.lastBackupDate ?? null,
        });
      };
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  expect(storedCredential).toEqual({
    extractable: false,
    keyUsages: ['encrypt'],
    passwordStored: false,
    lastBackupDate: expect.any(String),
  });
  await expect(page.getByText(/Увімкнено · остання копія/)).toBeVisible();
});

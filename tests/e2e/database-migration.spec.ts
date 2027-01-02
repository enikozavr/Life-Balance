import { test, expect } from '@playwright/test';

test('upgrades a version 1 database to version 3 and migrates legacy wheel scores', async ({ page }) => {
  await page.addInitScript(async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('life-balance', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        const stores: Record<string, string[]> = {
          categories: ['id', 'sortOrder', 'archived'],
          wheelAssessments: ['id', 'assessedAt'],
          goals: ['id', 'status', 'categoryId', 'deadline', 'archived'],
          goalProgressHistory: ['id', 'goalId', 'changedAt'],
          habits: ['id', 'active', 'categoryId'],
          habitCompletions: ['id', 'habitId', 'localDate'],
          journalEntries: ['id', 'createdAt', 'updatedAt', 'categoryId'],
          settings: ['key'],
          backupHistory: ['id', 'createdAt'],
          schemaMetadata: ['key'],
        };
        for (const [name, indexes] of Object.entries(stores)) {
          const store = database.createObjectStore(name, { keyPath: name === 'settings' || name === 'schemaMetadata' ? 'key' : 'id' });
          for (const index of indexes) {
            if (index === 'id' || index === 'key') continue;
            if (index === 'localDate') store.createIndex(index, index);
            else store.createIndex(index, index);
          }
          if (name === 'habitCompletions') store.createIndex('[habitId+localDate]', ['habitId', 'localDate'], { unique: true });
        }
        request.transaction!.objectStore('wheelAssessments').add({
          id: 'legacy-assessment',
          assessedAt: '2027-01-01T10:00:00.000Z',
          values: [{ categoryId: 'migration-category', categoryName: 'Міграційна сфера', score: 5, comment: '' }],
          average: 5,
          balance: 100,
          highest: 5,
          lowest: 5,
          spread: 0,
          schemaVersion: 1,
        });
        request.transaction!.objectStore('categories').add({
          id: 'migration-category',
          name: 'Міграційна сфера',
          description: 'Збережений запис до оновлення схеми',
          color: '#579bd1',
          sortOrder: 0,
          archived: false,
          createdAt: '2027-01-01T10:00:00.000Z',
          updatedAt: '2027-01-01T10:00:00.000Z',
        });
      };
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
  });

  await page.goto('/');
  await expect(page.getByText('Міграційна сфера', { exact: true }).first()).toBeVisible();

  const schema = await page.evaluate(async () => new Promise<{ version: number; hasKindIndex: boolean }>((resolve, reject) => {
    const request = indexedDB.open('life-balance');
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('backupHistory', 'readonly');
      const hasKindIndex = transaction.objectStore('backupHistory').indexNames.contains('kind');
      const version = database.version;
      database.close();
      resolve({ version, hasKindIndex });
    };
    request.onerror = () => reject(request.error);
  }));

  expect(schema).toEqual({ version: 30, hasKindIndex: true });

  const migratedAssessment = await page.evaluate(async () => new Promise<any>((resolve, reject) => {
    const request = indexedDB.open('life-balance');
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('wheelAssessments', 'readonly');
      const get = transaction.objectStore('wheelAssessments').get('legacy-assessment');
      get.onsuccess = () => { resolve(get.result); database.close(); };
      get.onerror = () => reject(get.error);
    };
    request.onerror = () => reject(request.error);
  }));
  expect(migratedAssessment.schemaVersion).toBe(2);
  expect(migratedAssessment.values[0].score).toBe(44.44);
  expect(migratedAssessment.average).toBe(44.44);
});


test('persists a newly saved life area after a page reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await page.getByRole('button', { name: 'Додати', exact: true }).click();
  await page.getByLabel('Назва сфери').fill('Перевірка збереження');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('Перевірка збереження', { exact: true }).first()).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Відкрити налаштування' }).click();
  await expect(page.getByText('Перевірка збереження', { exact: true }).first()).toBeVisible();
});

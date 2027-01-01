import { db } from '../database/db';

const tableNames = ['categories','wheelAssessments','goals','goalProgressHistory','habits','habitCompletions','journalEntries','settings','backupHistory','schemaMetadata'] as const;
type TableName = typeof tableNames[number];
export interface BackupEnvelope { format: 'life-balance-backup'; version: 1; createdAt: string; data: Record<TableName, any[]>; checksum: string }
async function digest(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2,'0')).join('');
}
async function snapshot(): Promise<Record<TableName, any[]>> {
  const data = {} as Record<TableName, any[]>;
  for (const name of tableNames) data[name] = await (db as any)[name].toArray();
  return data;
}
export async function exportBackupFile() {
  const payload = { format: 'life-balance-backup' as const, version: 1 as const, createdAt: new Date().toISOString(), data: await snapshot() };
  const file: BackupEnvelope = { ...payload, checksum: await digest(payload) };
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `life-balance-backup-${new Date().toISOString().slice(0,10)}.json`; a.click();
  URL.revokeObjectURL(url);
}
export async function validateBackup(input: any): Promise<BackupEnvelope> {
  if (!input || input.format !== 'life-balance-backup' || input.version !== 1 || !input.data || typeof input.data !== 'object') throw new Error('Непідтримуваний формат резервної копії.');
  for (const name of tableNames) if (!Array.isArray(input.data[name])) throw new Error(`У резервній копії відсутня таблиця ${name}.`);
  const payload = { format: input.format, version: input.version, createdAt: input.createdAt, data: input.data };
  if (typeof input.checksum !== 'string' || await digest(payload) !== input.checksum) throw new Error('Контрольна сума не збігається. Файл пошкоджений або змінений.');
  return input as BackupEnvelope;
}
export async function restoreBackup(backup: BackupEnvelope, mode: 'replace'|'merge' = 'replace') {
  const tables = tableNames.map(name => (db as any)[name]);
  await db.transaction('rw', tables as any, async () => {
    if (mode === 'replace') for (const table of tables) await table.clear();
    for (const name of tableNames) if (backup.data[name].length) await (db as any)[name].bulkPut(backup.data[name]);
  });
}

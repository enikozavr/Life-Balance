import { db, newId } from '../database/db';

const tableNames = ['categories','wheelAssessments','goals','goalProgressHistory','habits','habitCompletions','journalEntries','settings','backupHistory','schemaMetadata'] as const;
type TableName = typeof tableNames[number];
type BackupData = Record<TableName, any[]>;
export interface BackupEnvelope { format: 'life-balance-backup'; version: 1; createdAt: string; data: BackupData; checksum: string }

async function digest(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2,'0')).join('');
}
async function snapshot(): Promise<BackupData> {
  const data = {} as BackupData;
  const tables = tableNames.map(name => (db as any)[name]);
  await db.transaction('r', tables as any, async () => {
    for (const name of tableNames) {
      const rows = await (db as any)[name].toArray();
      // Internal restore checkpoints are intentionally not nested inside exports.
      data[name] = name === 'backupHistory' ? rows.filter((row: any) => row.kind !== 'internal').map((row: any) => ({ id: row.id, createdAt: row.createdAt, kind: row.kind, recordCount: row.recordCount })) : rows;
    }
  });
  return data;
}
export async function exportBackupFile() {
  const payload = { format: 'life-balance-backup' as const, version: 1 as const, createdAt: new Date().toISOString(), data: await snapshot() };
  const file: BackupEnvelope = { ...payload, checksum: await digest(payload) };
  const filename = `life-balance-backup-${new Date().toISOString().slice(0,10)}.json`;
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  // Prefer the native share sheet on iOS so the user can save to Files, AirDrop, or iCloud Drive.
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const sharedFile = new File([blob], filename, { type: 'application/json' });
    const shareData: ShareData = { files: [sharedFile], title: 'Life Balance — резервна копія' };
    if (!navigator.canShare || navigator.canShare({ files: [sharedFile] })) {
      await navigator.share(shareData);
      return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // Safari may start consuming the download asynchronously; revoke after the click has settled.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const primaryKeys: Record<TableName, string> = {
  categories: 'id', wheelAssessments: 'id', goals: 'id', goalProgressHistory: 'id',
  habits: 'id', habitCompletions: 'id', journalEntries: 'id', settings: 'key',
  backupHistory: 'id', schemaMetadata: 'key'
};
export async function validateBackup(input: any): Promise<BackupEnvelope> {
  if (!input || typeof input !== 'object' || Array.isArray(input) || input.format !== 'life-balance-backup' || input.version !== 1 || !input.data || typeof input.data !== 'object' || Array.isArray(input.data)) {
    throw new Error('Непідтримуваний формат резервної копії.');
  }
  if (typeof input.createdAt !== 'string' || Number.isNaN(Date.parse(input.createdAt))) throw new Error('Некоректна дата створення резервної копії.');
  for (const name of tableNames) {
    const rows = input.data[name];
    if (!Array.isArray(rows)) throw new Error(`У резервній копії відсутня таблиця ${name}.`);
    const key = primaryKeys[name];
    const seen = new Set<string>();
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index];
      if (!row || typeof row !== 'object' || Array.isArray(row) || typeof row[key] !== 'string' || !row[key].trim()) {
        throw new Error(`Некоректний запис ${index + 1} у таблиці ${name}.`);
      }
      if (seen.has(row[key])) throw new Error(`Повторюється ключ ${row[key]} у таблиці ${name}.`);
      seen.add(row[key]);
    }
  }
  const payload = { format: input.format, version: input.version, createdAt: input.createdAt, data: input.data };
  if (typeof input.checksum !== 'string' || await digest(payload) !== input.checksum) throw new Error('Контрольна сума не збігається. Файл пошкоджений або змінений.');
  return input as BackupEnvelope;
}
export async function restoreBackup(backup: BackupEnvelope, mode: 'replace'|'merge' = 'replace') {
  // Validate again at the service boundary so callers cannot bypass file validation.
  const verified = await validateBackup(backup);
  const tables = tableNames.map(name => (db as any)[name]);
  await db.transaction('rw', tables as any, async () => {
    const current: Partial<BackupData> = {};
    let recordCount = 0;
    for (const name of tableNames) {
      if (name === 'backupHistory') continue;
      const rows = await (db as any)[name].toArray();
      current[name] = rows;
      recordCount += rows.length;
    }
    await db.backupHistory.where('kind').equals('internal').delete();
    await db.backupHistory.add({ id: newId(), createdAt: new Date().toISOString(), kind: 'internal', recordCount, snapshot: current, checksum: await digest(current) });
    if (mode === 'replace') {
      for (const name of tableNames) if (name !== 'backupHistory') await (db as any)[name].clear();
    }
    for (const name of tableNames) {
      if (name === 'backupHistory') continue;
      const rows = verified.data[name];
      if (rows.length) await (db as any)[name].bulkPut(rows);
    }
  });
}

export async function validateCheckpointSnapshot(input: unknown, checksum?: string): Promise<BackupData> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Контрольна копія пошкоджена.');
  const snapshot = input as Partial<BackupData>;
  for (const name of tableNames) {
    if (name === 'backupHistory') continue;
    const rows = snapshot[name];
    if (!Array.isArray(rows)) throw new Error(`Контрольна копія пошкоджена: ${name}.`);
    const key = primaryKeys[name];
    const seen = new Set<string>();
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row) || typeof row[key] !== 'string' || !row[key].trim() || seen.has(row[key])) {
        throw new Error(`Контрольна копія пошкоджена: некоректні записи в ${name}.`);
      }
      seen.add(row[key]);
    }
  }
  if (checksum && await digest(snapshot) !== checksum) throw new Error('Контрольна копія пошкоджена: контрольна сума не збігається.');
  return snapshot as BackupData;
}
export async function restoreLatestCheckpoint() {
  const checkpoints = await db.backupHistory.where('kind').equals('internal').toArray();
  const checkpoint = checkpoints.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!checkpoint?.snapshot || typeof checkpoint.snapshot !== 'object') throw new Error('Контрольної копії для відновлення немає.');
  // Older checkpoints remain restorable; new checkpoints also carry a SHA-256 integrity check.
  const snapshot = await validateCheckpointSnapshot(checkpoint.snapshot, checkpoint.checksum);
  const tables = tableNames.filter(name => name !== 'backupHistory').map(name => (db as any)[name]);
  await db.transaction('rw', tables as any, async () => {
    for (const name of tableNames) {
      if (name === 'backupHistory') continue;
      const rows = snapshot[name] as any[];
      await (db as any)[name].clear();
      if (rows.length) await (db as any)[name].bulkPut(rows);
    }
  });
}

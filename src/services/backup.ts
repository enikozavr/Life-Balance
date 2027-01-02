import { db, newId } from '../database/db';
import { migrateLegacyWheelAssessment } from './wheelMetrics';

const tableNames = ['categories','wheelAssessments','goals','goalProgressHistory','habits','habitCompletions','journalEntries','settings','backupHistory','schemaMetadata'] as const;
type TableName = typeof tableNames[number];
type BackupData = Record<TableName, any[]>;
export interface BackupEnvelope { format: 'life-balance-backup'; version: 1; createdAt: string; data: BackupData; checksum: string }
export interface EncryptedBackupEnvelope {
  format: 'life-balance-backup-encrypted';
  version: 1;
  createdAt: string;
  kdf: 'PBKDF2';
  hash: 'SHA-256';
  cipher: 'AES-GCM';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

const encryptedIterations = 310_000;
const automaticBackupDatabaseName = 'life-balance-auto-backup';
const automaticBackupStoreName = 'credentials';
const automaticBackupCredentialId = 'daily';

interface AutomaticBackupCredential {
  id: typeof automaticBackupCredentialId;
  key: CryptoKey;
  salt: string;
  iterations: number;
  lastBackupDate?: string;
  attemptDate?: string;
  attemptAt?: number;
}

export interface AutomaticBackupStatus {
  enabled: boolean;
  lastBackupDate: string | null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function deriveBackupKey(
  password: string,
  salt: Uint8Array,
  iterations = encryptedIterations,
  usages: KeyUsage[] = ['encrypt', 'decrypt'],
): Promise<CryptoKey> {
  const passwordBytes = new TextEncoder().encode(password);
  const keyMaterial = await crypto.subtle.importKey('raw', passwordBytes, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    usages,
  );
}

export async function encryptBackupEnvelope(envelope: BackupEnvelope, password: string): Promise<EncryptedBackupEnvelope> {
  if (password.length < 12) throw new Error('Пароль має містити щонайменше 12 символів.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(password, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(envelope));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plaintext);
  return {
    format: 'life-balance-backup-encrypted',
    version: 1,
    createdAt: envelope.createdAt,
    kdf: 'PBKDF2',
    hash: 'SHA-256',
    cipher: 'AES-GCM',
    iterations: encryptedIterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
}

export function isEncryptedBackup(input: unknown): input is EncryptedBackupEnvelope {
  return !!input && typeof input === 'object' &&
    (input as EncryptedBackupEnvelope).format === 'life-balance-backup-encrypted';
}

export async function decryptBackupEnvelope(input: unknown, password: string): Promise<BackupEnvelope> {
  if (!isEncryptedBackup(input) || input.version !== 1 || input.kdf !== 'PBKDF2' ||
      input.hash !== 'SHA-256' || input.cipher !== 'AES-GCM' ||
      !Number.isSafeInteger(input.iterations) || input.iterations < 100_000 || input.iterations > 2_000_000) {
    throw new Error('Непідтримуваний формат зашифрованої резервної копії.');
  }
  let salt: Uint8Array;
  let iv: Uint8Array;
  let ciphertext: Uint8Array;
  try {
    salt = base64ToBytes(input.salt);
    iv = base64ToBytes(input.iv);
    ciphertext = base64ToBytes(input.ciphertext);
  } catch {
    throw new Error('Зашифровану резервну копію пошкоджено.');
  }
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) {
    throw new Error('Зашифровану резервну копію пошкоджено.');
  }
  try {
    const key = await deriveBackupKey(password, salt, input.iterations);
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource,
    );
    const envelope = JSON.parse(new TextDecoder().decode(decrypted));
    if (typeof input.createdAt !== 'string' || envelope.createdAt !== input.createdAt) {
      throw new Error('Зашифровану резервну копію пошкоджено.');
    }
    return await validateBackup(envelope);
  } catch (error) {
    if (error instanceof Error && (
      error.message === 'Зашифровану резервну копію пошкоджено.' ||
      error.message === 'Некоректна дата створення резервної копії.' ||
      error.message === 'Контрольна сума не збігається. Файл пошкоджений або змінений.' ||
      error.message.startsWith('У резервній копії') ||
      error.message.startsWith('Некоректний запис') ||
      error.message.startsWith('Повторюється ключ')
    )) throw error;
    throw new Error('Неправильний пароль або пошкоджена резервна копія.');
  }
}

function openAutomaticBackupDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') throw new Error('Автоматичне резервне копіювання недоступне в цьому браузері.');
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(automaticBackupDatabaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(automaticBackupStoreName, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Не вдалося відкрити сховище ключа резервної копії.'));
  });
}

async function getAutomaticBackupCredential(): Promise<AutomaticBackupCredential | null> {
  const database = await openAutomaticBackupDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(automaticBackupStoreName, 'readonly');
    const request = transaction.objectStore(automaticBackupStoreName).get(automaticBackupCredentialId);
    request.onsuccess = () => resolve((request.result as AutomaticBackupCredential | undefined) ?? null);
    request.onerror = () => reject(request.error ?? new Error('Не вдалося прочитати налаштування автоматичного резервування.'));
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => reject(transaction.error ?? new Error('Не вдалося прочитати налаштування автоматичного резервування.'));
  });
}

async function updateAutomaticBackupCredential(update: (credential: AutomaticBackupCredential) => AutomaticBackupCredential): Promise<void> {
  const database = await openAutomaticBackupDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(automaticBackupStoreName, 'readwrite');
    const store = transaction.objectStore(automaticBackupStoreName);
    const request = store.get(automaticBackupCredentialId);
    request.onsuccess = () => {
      if (!request.result) {
        transaction.abort();
        reject(new Error('Автоматичне резервне копіювання не налаштовано.'));
        return;
      }
      store.put(update(request.result as AutomaticBackupCredential));
    };
    request.onerror = () => reject(request.error ?? new Error('Не вдалося оновити налаштування автоматичного резервування.'));
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Не вдалося оновити налаштування автоматичного резервування.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Оновлення налаштувань автоматичного резервування скасовано.'));
  }).finally(() => database.close());
}

export async function getAutomaticBackupStatus(): Promise<AutomaticBackupStatus> {
  const credential = await getAutomaticBackupCredential();
  return { enabled: !!credential, lastBackupDate: credential?.lastBackupDate ?? null };
}

export async function configureAutomaticBackups(password: string): Promise<void> {
  if (password.length < 12) throw new Error('Пароль має містити щонайменше 12 символів.');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveBackupKey(password, salt, encryptedIterations, ['encrypt']);
  const database = await openAutomaticBackupDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(automaticBackupStoreName, 'readwrite');
    transaction.objectStore(automaticBackupStoreName).put({
      id: automaticBackupCredentialId,
      key,
      salt: bytesToBase64(salt),
      iterations: encryptedIterations,
    } satisfies AutomaticBackupCredential);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Не вдалося зберегти ключ резервного копіювання.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Збереження ключа резервного копіювання скасовано.'));
  }).finally(() => database.close());
}

export async function disableAutomaticBackups(): Promise<void> {
  const database = await openAutomaticBackupDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(automaticBackupStoreName, 'readwrite');
    transaction.objectStore(automaticBackupStoreName).delete(automaticBackupCredentialId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Не вдалося вимкнути автоматичне резервне копіювання.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Вимкнення автоматичного резервного копіювання скасовано.'));
  }).finally(() => database.close());
}

async function claimAutomaticBackup(date: string): Promise<number | null> {
  const database = await openAutomaticBackupDatabase();
  return new Promise<number | null>((resolve, reject) => {
    let claimedAt: number | null = null;
    const transaction = database.transaction(automaticBackupStoreName, 'readwrite');
    const store = transaction.objectStore(automaticBackupStoreName);
    const request = store.get(automaticBackupCredentialId);
    request.onsuccess = () => {
      const credential = request.result as AutomaticBackupCredential | undefined;
      if (!credential || credential.lastBackupDate === date) return;
      const now = Date.now();
      if (credential.attemptDate === date && now - (credential.attemptAt ?? 0) < 10 * 60 * 1000) return;
      claimedAt = now;
      store.put({ ...credential, attemptDate: date, attemptAt: now });
    };
    request.onerror = () => reject(request.error ?? new Error('Не вдалося перевірити розклад резервного копіювання.'));
    transaction.oncomplete = () => resolve(claimedAt);
    transaction.onerror = () => reject(transaction.error ?? new Error('Не вдалося підготувати автоматичну резервну копію.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Підготовку автоматичної резервної копії скасовано.'));
  }).finally(() => database.close());
}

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
export async function prepareBackupFile(password: string): Promise<File> {
  const payload = { format: 'life-balance-backup' as const, version: 1 as const, createdAt: new Date().toISOString(), data: await snapshot() };
  const envelope: BackupEnvelope = { ...payload, checksum: await digest(payload) };
  const encrypted = await encryptBackupEnvelope(envelope, password);
  const filename = `life-balance-backup-${new Date().toISOString().slice(0,10)}.lbbackup`;
  return new File([JSON.stringify(encrypted, null, 2)], filename, { type: 'application/octet-stream' });
}

async function prepareAutomaticBackupFile(credential: AutomaticBackupCredential): Promise<File> {
  const payload = { format: 'life-balance-backup' as const, version: 1 as const, createdAt: new Date().toISOString(), data: await snapshot() };
  const envelope: BackupEnvelope = { ...payload, checksum: await digest(payload) };
  const salt = base64ToBytes(credential.salt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(envelope));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, credential.key, plaintext);
  const encryptedEnvelope: EncryptedBackupEnvelope = {
    format: 'life-balance-backup-encrypted',
    version: 1,
    createdAt: envelope.createdAt,
    kdf: 'PBKDF2',
    hash: 'SHA-256',
    cipher: 'AES-GCM',
    iterations: credential.iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
  };
  const filename = `life-balance-backup-${new Date().toISOString().slice(0,10)}.lbbackup`;
  return new File([JSON.stringify(encryptedEnvelope, null, 2)], filename, { type: 'application/octet-stream' });
}

function downloadAutomaticBackupFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function runAutomaticBackupIfDue(): Promise<boolean> {
  const date = new Date().toISOString().slice(0, 10);
  const claimedAt = await claimAutomaticBackup(date);
  if (claimedAt === null) return false;
  try {
    const credential = await getAutomaticBackupCredential();
    if (!credential) throw new Error('Автоматичне резервне копіювання не налаштовано.');
    const file = await prepareAutomaticBackupFile(credential);
    downloadAutomaticBackupFile(file);
    await updateAutomaticBackupCredential(current => ({
      ...current,
      lastBackupDate: date,
      attemptDate: undefined,
      attemptAt: undefined,
    }));
    return true;
  } catch (error) {
    await updateAutomaticBackupCredential(current => current.attemptAt === claimedAt
      ? { ...current, attemptDate: undefined, attemptAt: undefined }
      : current);
    throw error;
  }
}

// Call this directly from a fresh user click. Do not await database work before navigator.share().
export async function deliverBackupFile(file: File): Promise<'shared' | 'downloaded'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Life Balance — резервна копія' });
      return 'shared';
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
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
      const rows = name === 'wheelAssessments' ? verified.data[name].map(migrateLegacyWheelAssessment) : verified.data[name];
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
      const rows = name === 'wheelAssessments' ? (snapshot[name] as any[]).map(migrateLegacyWheelAssessment) : snapshot[name] as any[];
      await (db as any)[name].clear();
      if (rows.length) await (db as any)[name].bulkPut(rows);
    }
  });
}

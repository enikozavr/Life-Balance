import { describe, it, expect } from 'vitest';
import { validateBackup, validateCheckpointSnapshot, encryptBackupEnvelope, decryptBackupEnvelope, isEncryptedBackup } from '../../src/services/backup';

const names = ['categories','wheelAssessments','goals','goalProgressHistory','habits','habitCompletions','journalEntries','settings','backupHistory','schemaMetadata'];
async function makeBackup(data: Record<string, any[]> = Object.fromEntries(names.map(name => [name, []]))) {
  const payload = { format: 'life-balance-backup', version: 1, createdAt: '2027-01-02T10:00:00.000Z', data };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const checksum = [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2,'0')).join('');
  return { ...payload, checksum };
}

describe('backup validation', () => {
  it('accepts a complete backup with a valid checksum', async () => {
    await expect(validateBackup(await makeBackup())).resolves.toMatchObject({ format: 'life-balance-backup', version: 1 });
  });

  describe('encrypted backups', () => {
    it('encrypts backup data and decrypts it with the correct password', async () => {
      const plaintext = await makeBackup();
      const encrypted = await encryptBackupEnvelope(plaintext, 'correct horse 2027');

      expect(isEncryptedBackup(encrypted)).toBe(true);
      expect(JSON.stringify(encrypted)).not.toContain('goals');
      await expect(decryptBackupEnvelope(encrypted, 'correct horse 2027')).resolves.toMatchObject({
        format: 'life-balance-backup',
        version: 1,
      });
    });

    it('rejects an incorrect password', async () => {
      const plaintext = await makeBackup();
      const encrypted = await encryptBackupEnvelope(plaintext, 'correct horse 2027');

      await expect(decryptBackupEnvelope(encrypted, 'wrong horse 2027')).rejects.toThrow(
        'Неправильний пароль або пошкоджена резервна копія.',
      );
    });
  });
  it('rejects a missing table', async () => {
    const backup = await makeBackup();
    delete backup.data.habits;
    await expect(validateBackup(backup)).rejects.toThrow('У резервній копії відсутня таблиця habits.');
  });
  it('rejects records without the table primary key', async () => {
    const data = Object.fromEntries(names.map(name => [name, []]));
    data.goals = [{ title: 'No ID' }];
    await expect(validateBackup(await makeBackup(data))).rejects.toThrow('Некоректний запис 1 у таблиці goals.');
  });
  it('rejects duplicate primary keys', async () => {
    const data = Object.fromEntries(names.map(name => [name, []]));
    data.goals = [{ id: 'same' }, { id: 'same' }];
    await expect(validateBackup(await makeBackup(data))).rejects.toThrow('Повторюється ключ same у таблиці goals.');
  });
  it('rejects a modified file when its checksum no longer matches', async () => {
    const backup = await makeBackup();
    backup.data.goals.push({ id: 'changed-after-checksum' });
    await expect(validateBackup(backup)).rejects.toThrow('Контрольна сума не збігається.');
  });
  it('rejects an invalid backup timestamp', async () => {
    const backup = await makeBackup();
    backup.createdAt = 'not-a-date';
    await expect(validateBackup(backup)).rejects.toThrow('Некоректна дата створення резервної копії.');
  });
});

describe('restore checkpoint validation', () => {
  const emptySnapshot = () => Object.fromEntries(names.filter(name => name !== 'backupHistory').map(name => [name, []]));
  it('accepts a structurally valid checkpoint', async () => {
    await expect(validateCheckpointSnapshot(emptySnapshot())).resolves.toBeTruthy();
  });
  it('rejects a checkpoint with a missing table', async () => {
    const snapshot = emptySnapshot();
    delete snapshot.habits;
    await expect(validateCheckpointSnapshot(snapshot)).rejects.toThrow('Контрольна копія пошкоджена: habits.');
  });
  it('rejects duplicate primary keys in a checkpoint', async () => {
    const snapshot = emptySnapshot();
    snapshot.goals = [{ id: 'duplicate' }, { id: 'duplicate' }];
    await expect(validateCheckpointSnapshot(snapshot)).rejects.toThrow('некоректні записи в goals');
  });
  it('rejects a checkpoint with a mismatched checksum', async () => {
    await expect(validateCheckpointSnapshot(emptySnapshot(), 'invalid')).rejects.toThrow('контрольна сума не збігається');
  });
});

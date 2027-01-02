# Backup and restore

Life Balance exports an encrypted backup containing all application tables. The backup uses PBKDF2-SHA256, a random salt, and AES-256-GCM authenticated encryption.

1. Open Settings → Export backup.
2. Enter and confirm a password of at least 12 characters.
3. Save the downloaded backup file to Files/iCloud Drive or another trusted location.
4. On the destination device, open Life Balance → Settings → Import backup.
5. Enter the password used when the backup was created.
6. Choose **Replace** to replace local data or **Merge** to merge records by their IDs, then confirm.

The password is never stored by the application. Losing the password makes the backup impossible to decrypt. The application also supports importing legacy plaintext JSON backups for migration, but new exports are always encrypted.

## Automatic daily backups

In Settings, enable **Automatic daily backups** and set a backup password. The first encrypted file is downloaded immediately, then another is created once per day while Life Balance is open. Files are saved to the browser's Downloads location; allow automatic downloads for the site if the browser asks. This browser feature does not run while the app is closed and may be restricted by browser settings.

The password is not stored. A non-extractable encryption key is stored locally in a separate IndexedDB database so daily files can be encrypted without asking for the password each time. Use the same password to import these files on this or another device. Disabling automatic backups deletes the local key, but does not delete downloaded files.

The restore is applied in a single IndexedDB transaction. If the transaction fails, its writes are rolled back. Browser storage can still be removed by the operating system or by clearing website data, so keep an independent backup file.

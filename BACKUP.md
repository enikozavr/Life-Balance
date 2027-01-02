# Backup and restore

Life Balance exports an encrypted backup containing all application tables. The backup uses PBKDF2-SHA256, a random salt, and AES-256-GCM authenticated encryption.

1. Open Settings → Export backup.
2. Enter and confirm a password of at least 12 characters.
3. Save the downloaded backup file to Files/iCloud Drive or another trusted location.
4. On the destination device, open Life Balance → Settings → Import backup.
5. Enter the password used when the backup was created.
6. Choose **Replace** to replace local data or **Merge** to merge records by their IDs, then confirm.

The password is never stored by the application. Losing the password makes the backup impossible to decrypt. The application also supports importing legacy plaintext JSON backups for migration, but new exports are always encrypted.

The restore is applied in a single IndexedDB transaction. If the transaction fails, its writes are rolled back. Browser storage can still be removed by the operating system or by clearing website data, so keep an independent backup file.

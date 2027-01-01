# Backup and restore

Life Balance exports a JSON backup containing all application tables. The file includes a SHA-256 checksum to detect accidental corruption.

1. Open Settings → Export backup.
2. Save the downloaded JSON file to Files/iCloud Drive or another trusted location.
3. On the destination device, open Life Balance → Settings → Import backup.
4. Choose **Replace** to replace local data or **Merge** to merge records by their IDs, then confirm.

The checksum is not encryption or authentication. Anyone with access to the JSON file can read its contents. Store the file securely. Password-encrypted backups are not part of this repository snapshot.

The restore is applied in a single IndexedDB transaction. If the transaction fails, its writes are rolled back. Browser storage can still be removed by the operating system or by clearing website data, so keep an independent backup file.

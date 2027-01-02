# Privacy

Life Balance stores personal records in the browser's local IndexedDB database. No account, external database, advertising SDK, or analytics service is configured. A backup file leaves the browser only when the user explicitly exports it or enables automatic daily backups. Exported files are encrypted; anyone with access to an unencrypted legacy backup can read its contents. The password is not stored by the application. If automatic backups are enabled, a non-extractable, encrypt-only key is stored locally in a separate IndexedDB database and used to encrypt the daily backup file.

# Backup and restore

The application supports JSON export and import. Encrypted exports use AES-256-GCM with a fresh 96-bit IV and a key derived from the user's password using PBKDF2-HMAC-SHA-256 (310,000 iterations), with a fresh 128-bit salt. The password is not persisted. Losing it makes the encrypted backup unrecoverable.

Before a restore, the current database is copied into a bounded internal snapshot history (up to five snapshots). Internal snapshots are stored in IndexedDB and are not an independent backup: clearing browser storage or removing the PWA can remove them. A replace restore is performed in one IndexedDB transaction; on transaction failure IndexedDB rolls it back.

The SHA-256 checksum detects accidental corruption, not malicious tampering or unauthorized modification.

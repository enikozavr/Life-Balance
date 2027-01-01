# Life Balance — architecture

## Runtime
- React + TypeScript + Vite; mobile-first PWA.
- Dexie / IndexedDB is the source of truth. No remote database or analytics.
- Domain calculations live in `src/services`, not in presentation components.

## Layers
- `app`, `features`, `components`: UI and navigation.
- `services`: wheel metrics, goal progress history, habit scheduling/statistics, backup validation and restore.
- `database`: Dexie schema and UUID creation.
- `types`: domain records.
- `public`: PWA manifest icons and static assets.

## Data integrity
- Wheel assessments snapshot category IDs and names. Editing a category does not mutate prior snapshots.
- Goal progress changes write the goal and its history in one IndexedDB transaction.
- Habit completions have a unique compound index on [habitId+localDate] to prevent duplicate day entries.
- Restore writes all tables in one IndexedDB transaction; a transaction failure aborts the restore.
- Backup checksum is SHA-256 over the canonical serialized payload. It detects corruption, not malicious tampering.

## Platform boundaries
- GitHub Pages serves static assets only.
- The app can work offline after its static shell is cached.
- iOS PWA background execution and scheduled local notifications are not guaranteed. Habit tracking is independent of reminders.
- Browser storage can be evicted. Exported JSON files are the portable backup mechanism.

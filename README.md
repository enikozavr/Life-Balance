# Life Balance

**Life Balance** — mobile-first, local-first PWA for personal life management, based on the Wheel of Life framework. Ukrainian interface. The application stores data in the browser's IndexedDB; it does not require an account or a remote application backend.

## Features in this development snapshot

- Eight configurable life areas and wheel assessments from 1 to 10.
- Assessment history with average, spread and balance metrics.
- Goals with progress history.
- Habit tracking, scheduling and streak statistics.
- Personal journal with search, edit and delete.
- Period-based analytics.
- JSON backup export, SHA-256 integrity validation, and replace/merge restore.
- Installable PWA shell for iPhone Safari and offline static assets.

## Local development

Requires Node.js 22 or later.

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## GitHub Pages

The Vite build uses `/Life-Balance/` as its base path in GitHub Actions. Enable **Settings → Pages → Build and deployment → GitHub Actions**. A push to `main` triggers verification and deployment. The published URL will be:

`https://enikozavr.github.io/Life-Balance/`

## Data and privacy

Records are stored locally in IndexedDB. They are not synchronized between devices. Export a backup before clearing browser data or removing the PWA. The SHA-256 checksum detects accidental file corruption; it is not encryption or authentication. Password-encrypted backups are not included in this repository snapshot.

## Verification status

The source has been transferred to GitHub. A successful TypeScript check, automated test run, production build, and Pages deployment have **not yet been confirmed**. Treat this as a development snapshot until the GitHub Actions run completes successfully and the iPhone installation is tested.

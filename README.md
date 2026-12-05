# HaqGuard AI

Predict a household electricity bill before it arrives, warn on the 200-unit line, and audit the printed bill against encoded NEPRA rules.

The household in this build is a PESCO residential non-ToU consumer with a traditional meter.

## Development

```powershell
npm install
npm run dev
```

- App: http://127.0.0.1:5173
- API health: http://127.0.0.1:8787/api/health

Copy `.env.example` to `.env` when you add an AI or OCR key. The app runs without those keys.

Image bills use local English OCR in the browser. The image is not sent to an external model; only OCR text is posted to the local HaqGuard API for field extraction. Image OCR assets and language data are served from installed packages by the local server.

## Validation

```powershell
npm test
npm run typecheck
npm run build
npm run check
```

## Production preview

```powershell
npm run preview
```

This builds the SPA and serves it together with the API at `http://127.0.0.1:8787`. API health remains at `http://127.0.0.1:8787/api/health`.

## SQLite backup

POST to `http://127.0.0.1:8787/api/backup` to create a timestamped copy under `data/backups/`. Backups are local copies only.
The Agent activity page lists local backups and lets you create or download them.
Restoring a backup validates the file before replacement, creates a pre-restore safety copy, and rolls back if validation or installation fails.
Backups can be downloaded or deleted from the Agent activity page after confirmation.

## Phase

Phase 13 is in progress. Saved alerts and reminders can be deleted locally with confirmation. Tariff rupee amounts remain unknown until authoritative rates are encoded in `data/tariffs.json`.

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

Copy `.env.example` to `.env` to configure optional local SMTP notification delivery. The app runs without SMTP; threshold warnings remain visible in the dashboard. Keep real credentials only in the untracked `.env` file.

The first visit asks for a contact email (no password or login account is created), then requires a bill to be imported before showing analysis. Email and bill data are stored in the local SQLite database. Email alerts are sent only for supported predictions that may cross 200 kWh, and the app reports SMTP acceptance rather than claiming inbox delivery. Forecasts are deterministic estimates; unsupported categories, missing tariff amounts, and unencoded rule data remain unsupported or unknown.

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
The Data & privacy page lists local backups and lets you create or download them.
Restoring a backup validates the file before replacement, creates a pre-restore safety copy, and rolls back if validation or installation fails.
Backups can be downloaded or deleted from the Data & privacy page after confirmation.

## Phase

Phase 14 adds email-first onboarding, bill-gated analysis, dashboard-based estimates and monthly printed amounts, SMTP threshold notices, and a Data & privacy page. Tariff rupee amounts remain unknown until authoritative rates are encoded in `data/tariffs.json`.

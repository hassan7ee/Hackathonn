# HaqGuard AI

Predict a household electricity bill before it arrives, warn on the 200-unit line, and audit the printed bill against encoded NEPRA rules.

The household in this build is a PESCO residential non-ToU consumer with a traditional meter.

## Run

```powershell
npm install
npm run dev
```

- App: http://127.0.0.1:5173
- API health: http://127.0.0.1:8787/api/health

Copy `.env.example` to `.env` when you add an AI or OCR key. The app runs without those keys.

## Phase

Phase 4 is in place. It hardens the full local workflow: import and correct bill history, forecast usage, run local CSM/scope checks, save alerts and reminders, and draft/approve complaints. Tariff rupee amounts remain unknown until authoritative rates are encoded in `data/tariffs.json`.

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

Phase 2 is in place. Import a bill from a sample, pasted text, a text or PDF file, a reference number (official portal handoff only), or manual entry. Correct the fields, save, and the dashboard shows that history.

# CONTINUATION PROMPT — paste everything below the line into the next model

----- BEGIN PROMPT -----

You are continuing an unfinished hackathon build. Do not restart the design. Implement the product from the checkpoint below. Read the repo before editing. Build inside the existing git repository. Do not ask a long list of clarifying questions. Choose the defaults in this prompt and keep going until the acceptance tests pass.

## Checkpoint (as of 5 Dec 2026)

Phase 1 is done. Start at Phase 2. Do not rebuild the shell.

Done:
- React + Vite + Tailwind on port 5173, Express on port 8787, proxy `/api`
- SQLite via `node:sqlite` at `data/haqguard.db` (gitignored). Tables: consumers, bills, readings, alerts, reminders, agent_logs, complaints
- Shared types in `shared/types.ts`
- `GET /api/health` returns ok
- Six routes exist; only Dashboard talks to the API. Other pages are placeholders
- `AGENTS.md`, `README.md`, `.env.example`, `tests/health.test.ts` (passing)
- Node.js 26 installed at `C:\Program Files\nodejs`. New shells may need `$env:PATH = "C:\Program Files\nodejs;" + $env:PATH`
- Dev server may already be running. Do not start a second one on 5173/8787

Not done: bill import, tariffs, forecast, agent, audit, complaints, sample bills, csm-rules, tariffs.json.

- Machine workspace: `C:\Users\hassa\Hackathon`
- Git repository (work here): `C:\Users\hassa\Hackathon\Hackathon`
- Remote: `https://github.com/hassan7ee/Hackathonn.git` (note the double n)
- Branch: `main`
- `git` may be missing from the Windows PATH. Do not change git config.
- Do not commit unless the user explicitly asks.
- OS: Windows, shell: PowerShell.

Continue with Phase 2, then Phases 3–7 in order. Phase 8 only after the local app passes its tests.

## Product

Name: **HaqGuard AI — Predict, Prevent and Protect**

One user: a Pakistani household with a traditional (non-smart) single-phase meter, ordinary **PESCO residential non-ToU** supply. Other categories are unsupported and must be labeled unsupported. Do not invent rules for them.

One agent goal: **predict electricity cost before the bill arrives, warn if the household may cross the 200-unit protected threshold, audit the bill afterward against verified NEPRA Consumer Service Manual rules, and take a practical action (alert or reminder) only after the tool runs. Complaint text is drafted for human approval. Never claim a complaint was filed unless an official system confirms receipt.**

Differentiator: an agent that predicts expenses before billing, audits them with verified Pakistani regulations, and creates real consumer-protection actions. A chatbot that only explains bills fails the theme.

No custom hardware. No medical features. Do not instruct anyone to open a meter, bypass a seal, or alter wiring.

## Stack (one language: TypeScript)

- Frontend: React + Vite + Tailwind + Recharts, in `src/`
- Backend: Node.js + Express + TypeScript, in `server/`
- Database: SQLite via `better-sqlite3` (file `data/haqguard.db`, gitignored)
- Tests: Vitest
- Charts: Recharts
- Complaint PDF: jsPDF (client or server; English + Urdu text in the draft even if the PDF font is English-only — also show Urdu on screen)
- PDF read: `pdfjs-dist` or `pdf-parse` for text PDFs
- Bill image: accept image/PDF upload. If `OCR_API_KEY` or a vision base URL is set, call it. Always also parse structured text and the bundled sample bills. If OCR fails, show the extracted fields for correction and allow manual entry. Never block onboarding on OCR.
- Weather: Open-Meteo forecast + archive. No API key. Default location Peshawar (`latitude=34.0151`, `longitude=71.5249`) unless the user sets city.
- AI agent: OpenAI-compatible tool calling.
  - `AI_BASE_URL` (default `https://integrate.api.nvidia.com/v1`)
  - `AI_API_KEY`
  - `AI_MODEL` (default a tool-calling NVIDIA model such as `meta/llama-3.1-70b-instruct`; if the call fails, try `AI_MODEL_FALLBACK`)
- If no API key or the model errors: run a **deterministic orchestrator** that still calls the same executable tools, logs every call, and labels the run `planner: deterministic-fallback`. The dashboard must still show a real alert/reminder. Do not fake tool results.
- Dev: Vite on port 5173, proxy `/api` to Express on port 8787. One `npm run dev` starts both.

## Shared data contract

Use this shape everywhere (DB, API, agent tools):

```ts
type BillingMonth = {
  month: string;            // YYYY-MM
  readingDate?: string;     // ISO date
  previousReading?: number;
  currentReading?: number;
  multiplyingFactor: number; // default 1
  units: number;            // kWh consumed in the period
  days?: number;
  amount?: number;          // PKR if printed
  adjustments?: number;
  exported?: boolean;
};

type Consumer = {
  id: string;
  name: string;
  referenceNumber?: string;
  disco: "PESCO";
  category: "residential-non-tou";
  sanctionedLoadKw?: number;
  protectedEligible: boolean | null; // null = unknown
  consecutiveMonthsAtOrBelow200?: number;
  meterType: "traditional";
  city: string;
  history: BillingMonth[]; // up to 12+, newest last
};
```

## Folder structure to create

```
HaqGuard/   (this repo root: C:\Users\hassa\Hackathon\Hackathon)
├── AGENTS.md
├── README.md
├── CONTINUATION_PROMPT.md   (already exists — do not delete)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .env.example
├── .gitignore
├── src/pages/{Dashboard,Onboarding,Forecast,BillAudit,Complaints,AgentActivity}.tsx
├── src/components/
├── src/App.tsx
├── server/index.ts
├── server/database.ts
├── server/agent/{agent.ts,tools.ts}
├── server/engine/{tariffEngine.ts,forecastEngine.ts,auditEngine.ts}
├── server/services/{billParser.ts,weather.ts,pitc.ts,reminders.ts}
├── data/{tariffs.json,csm-rules.json,sample-bills.json}
├── tests/{tariff.test.ts,forecast.test.ts,audit.test.ts}
└── docs/technical-report.md
```

## Hard boundaries (put these in AGENTS.md)

- Original software for one household goal. No custom hardware.
- Electrical safety: never advise opening the meter, breaking a seal, or unsafe wiring.
- Privacy: store bills locally in SQLite. Do not send the full bill image to the model unless the user turns on "Send bill image to AI". Reference numbers stay local. No hardcoded secrets. `.env` gitignored.
- Regulatory: only apply rules encoded in `data/csm-rules.json` and `data/tariffs.json`. If a charge or category is not in those files, return `unknown`, never a guessed rupee amount.
- Do not claim PITC/NEPRA/DISCO accepted a complaint. Provide copy text, PDF, and an official portal link.
- Do not depend on a public PITC or NEPRA developer API. Those were not verified. `server/services/pitc.ts` may only open/return the official bill portal URL and accept a user-imported bill. Portal to link: the public PITC/DISCOs bill page the team already knows (use `https://bill.pitc.com.pk/` as the handoff URL and label it "official portal handoff", not "API success").
- Complaints portal handoff: PITC CCMS / DISCO complaint page as an external link, not an automatic POST.
- Tariff scope: PESCO residential non-ToU only.
- Forecasts are model estimates. If fewer than 3 history months, show low confidence and an illustrative scenario, not a fake precise probability.
- Human approval before any complaint is marked ready. Agent may draft. User must click Approve.

## Data files you must write

### `data/tariffs.json`

Versioned snapshot for **PESCO residential non-ToU**. Before filling rupee rates, search the web for NEPRA S.R.O. 279(I)/2026 (February 2026) and any later notification that covers the current billing month. Store:

- `source`, `sro`, `effectiveFrom`, `disco: "PESCO"`, `category: "residential-non-tou"`
- `protected.maxUnits: 200` and the eligibility rule you actually encode (do not invent extra legal tests)
- slab variable charges (PKR/kWh) and fixed charges (PKR/month) for protected vs unprotected
- known taxes only if the notification states them (GST/electricity duty). Otherwise `{ "id": "tax", "status": "unknown" }`
- `verified: true` only for numbers copied from the notification. Otherwise `verified: false` and the UI must say "illustrative rate — not a NEPRA-verified figure".

Deterministic functions only. Same input → same output. Include estimates at 199, 200, 201, and a higher unit level (for example 250 and 350).

Billing period: `units = (currentReading - previousReading) * multiplyingFactor`. If dates exist, `billedUnits = units * (daysInCalendarMonth / cycleDays)` only when the audit rule says pro-rata applies. Do not apply pro-rata to every long cycle.

Protected pro-rata example that **must** be a unit test (CSM illustration, specified conditions, not a universal rule):

- 208 units recorded over 33 days
- calendar month length 30 days
- illustrated treatment: bill **189** units in the current month, carry **19** forward, **protected status retained for that month**
- Implement this as an explicit named rule `protected-prorata-csm-example` with `appliesWhen` documented in JSON. If conditions are not met, do not force this split.

### `data/csm-rules.json`

Encode these clauses from CSM revised November 26, 2025. Paraphrase; do not paste long copyrighted manual text. Each rule: `id`, `section`, `plainLanguage`, `check` (machine condition), `complaintType`, `handlingDays`.

| Section | What to implement |
|---|---|
| 6.1.1 | Compare reading dates to a routine monthly cycle |
| 6.1.1.1–2 | Pro-rata and carry-forward only when the encoded condition matches |
| 6.1.3 / 6.1.3.1–2 | Meter-reading snapshot evidence; allow user-entered reading note |
| 6.4.1 | Bill should carry identity, readings, units, history (about 12 months), amounts |
| 6.4.2 | Flag accumulated readings |
| 6.8 | Explain installment / due-date extension as an option, do not file it |
| 10.3 | Classify billing complaints |
| 15.1 | If unresolved, explain Provincial Office of Inspection and NEPRA as further options |

Complaint handling periods to encode:

- Wrong meter reading or calculation: 7 days
- Tariff change: 30 days
- Incorrect late payment surcharge: 3 days
- Relevant adjustments and due-date extension: 3 days
- Detection bill: 15 days
- Defective meter replacement: no later than 2 billing cycles

### `data/sample-bills.json`

Two fictional but realistic PESCO residential samples (mark `fictional: true`):

1. **Normal import** — household in Peshawar, reference number, sanctioned load, tariff label residential, 12 months of kWh (winter lower, summer higher, latest month around 105 kWh so the forecast can project toward ~230 in hot weather). Include reading dates, previous/current readings, multiplying factor 1, amounts.
2. **Pro-rata discrepancy** — 208 units over 33 days in a 30-day month, protected consumer, bill that incorrectly charges all 208 on unprotected or full-cycle terms so the auditor can flag it and show 189 + 19 carry-forward.

Onboarding must be able to load either sample with one click so the demo works with no OCR.

## Phase 1 — setup

- npm project, React+Vite+TS, Tailwind, Express+TS, SQLite schema: `consumers`, `bills`, `readings`, `alerts`, `reminders`, `agent_logs`, `complaints`.
- `.env.example` with the AI and optional OCR keys empty.
- `AGENTS.md` with hackathon boundaries above.
- `README.md` with run steps.
- Shared types in `server/types.ts` imported by engines (frontend may duplicate a thin `src/types.ts`).
- CORS + JSON body + static API.
- Acceptance: `npm run dev` serves UI and `GET /api/health`.

## Phase 2 — registration and extraction

Page `src/pages/Onboarding.tsx`, parser `server/services/billParser.ts`.

Three methods:

1. Upload bill image/PDF or paste bill text. Extract category, sanctioned load, dates, readings, units, amounts, adjustments, up to 12 history rows. Regex/text parser must work on the sample text. OCR is optional.
2. Reference number: do not pretend an API returned data. Save the reference, show "Authorized automatic retrieval is not available", link to the official portal, then let the user paste/upload the bill.
3. Manual entry of the essential fields and at least one month, with add-row for history.

User can edit every field before save. Save to SQLite. Dashboard then shows history without retyping each month.

Acceptance: load sample bill 1 and the dashboard shows 12 months.

## Phase 3 — tariff engine

`server/engine/tariffEngine.ts` + tests.

- Units from readings × MF
- Protected vs unprotected from history (encode: eligible only if the JSON rule says so; default demo rule — protected if each of the last 6 billed months is ≤ 200, else unprotected or unknown if history is short)
- Energy + fixed + known taxes + adjustments
- 199 / 200 / 201 / higher comparisons (show the cliff if rates differ)
- Unknown line items stay `unknown`
- Pure functions, no LLM math

Acceptance: Vitest, same inputs → same bill. Unknown charge not invented.

## Phase 4 — forecast and weather

`server/services/weather.ts`, `server/engine/forecastEngine.ts`.

- Fetch Open-Meteo archive (past months matching history) and forecast (daily temp for the rest of the implied month).
- If the network fails, use a labeled offline Peshawar monthly temperature table and set `weatherSource: "offline-fallback"`.
- Stats: mean, sample standard deviation, summer (May–Sep) vs winter (Nov–Feb) average, 3-month moving average, simple linear regression of units on average temperature, prediction interval from residual error.
- Monte Carlo: 1000 simulations, normal noise from residual SD (seedable RNG, default seed 42 so tests are stable).
- `P(U>200) = count(sim > 200) / 1000`. If history < 3 months, `confidence: "low"` and do not present the percent as a reliable forecast; still return the illustrative number labeled illustrative.
- Current partial reading (units so far this cycle) must change the projection (scale by days elapsed vs days in month, then add expected remaining).
- Event simulator: wedding/gathering adds a user-entered extra kWh (default +40) and recomputes probability.
- Changing forecast temperature bias (slider, °C) recomputes.

Acceptance: test that a hotter bias or an added meter reading changes projected units. Dashboard example to support: recorded 105 kWh, a hot-month projection that can land near the low 200s, remaining units to 200, probability shown with the simulation count.

## Phase 5 — agent

`server/agent/tools.ts` exports real functions the model or fallback can call:

| Tool | Behavior |
|---|---|
| `getConsumerHistory` | Read SQLite |
| `fetchWeather` | Open-Meteo or offline fallback |
| `predictConsumption` | forecast engine |
| `calculateBill` | tariff engine |
| `auditBill` | audit engine |
| `createAlert` | INSERT alert |
| `scheduleReminder` | INSERT reminder |
| `retrievePolicy` | lookup `csm-rules.json` by topic |
| `prepareComplaint` | draft only, status `draft` |
| `logAction` | INSERT agent_logs |

Agent loop in `server/agent/agent.ts`:

- System prompt states the goal, the PESCO residential limit, and "never claim a complaint was submitted".
- Tools described as JSON schema.
- Max 8 tool rounds.
- On model failure, deterministic plan for the user utterance "prevent an unexpected bill increase":
  1. getConsumerHistory
  2. fetchWeather
  3. predictConsumption
  4. calculateBill at projected units and at 199/200/201
  5. createAlert if P(U>200) ≥ 0.5 or projected units > 200
  6. scheduleReminder for a meter reading in 3 days
  7. logAction
- Every call stored with name, args, result summary, timestamp, success/error.
- If a tool throws, log the error and continue with fallback data. Do not crash the request.

API: `POST /api/agent` `{ message, consumerId }`.

Acceptance: that prompt creates an alert or reminder visible on the dashboard and a row in Agent Activity. This must work with no AI key.

## Phase 6 — audit and complaints

`server/engine/auditEngine.ts`, page `src/pages/Complaints.tsx`.

- Run CSM checks against the saved bill.
- Sample bill 2 must flag the pro-rata issue, cite §6.1.1, show 208 over 33 days → illustrated 189 billed + 19 carry-forward, protected retained, and the handling clock (7 days for wrong calculation).
- Complaint draft in English and Urdu (short, plain, the user's own facts: reference, month, units, what seems wrong, clause id, what they ask). Status `draft`.
- User edits, clicks **Approve draft**. Only then status `approved-by-consumer` and PDF/download + "Open official complaint portal" link.
- Tracking number is entered by the user after they submit elsewhere. Optional follow-up reminder from `handlingDays`.
- Do not add a button that says Submitted unless a tracking number was typed by the user. Label that "I recorded the tracking number", not "HaqGuard filed this".

## Phase 7 — six screens

Nav with large buttons:

1. **Dashboard** — household, latest units, 200-unit shield (safe / at risk), alerts, reminders, link to run the agent goal in one click: "Prevent a surprise bill".
2. **Import bill** — three methods + sample buttons + field corrections.
3. **Forecast** — chart of history vs projection, threshold line at 200, weather note, event simulator, temperature bias, probability and confidence.
4. **Bill audit** — line items, unknown charges, discrepancies, clause text.
5. **Complaints** — draft, Urdu/English, approve, PDF, portal link, tracking number.
6. **Agent activity** — actual tool name, args, result, time. Empty state explains nothing has run.

Plain language. Urdu labels for the main nav and the shield if time allows (`اردو` toggle stored in `localStorage`). Big type, high contrast, works at 1280px and 390px width.

Error states to handle in UI (not only tests): bad OCR / empty extract, missing history, weather failure banner, units already above 200, 28-day vs 33-day cycle, tariff boundary 199/200/201, agent error string.

## Phase 8 — if the app already passes tests

- `docs/technical-report.md`: problem, user, architecture, tools, tariff scope, what is not integrated (PITC API, auto filing), how to demo the 9-step script below, credits (Open-Meteo, NEPRA CSM, NEPRA tariff notification, LUMS REWD-P as background research only — do not pretend the model was trained on LUMS unless a file is actually loaded).
- LUMS REWD-P: do not block on downloading it. A comment in the report that the forecast is household-history + weather, and REWD-P was not bundled, is honest.
- `npm run build` must succeed.
- Optional `render.yaml` or a `Procfile` note. Do not spend the session fighting deploy if local demo works.

## Demo script the UI must support without extra typing

1. Load sample bill 1 → dashboard history appears.
2. Run agent "Prevent a surprise bill" → weather tool + forecast tool in the log.
3. Forecast page shows projected kWh and P(U>200).
4. Add a gathering (+40 kWh) → numbers change.
5. Reminder exists on the dashboard.
6. Load sample bill 2.
7. Audit shows CSM pro-rata illustration.
8. Approve → bilingual draft download. No false "submitted".
9. Agent activity lists real tool calls.

## API sketch

- `GET /api/health`
- `GET/POST /api/consumers`
- `POST /api/bills/parse` `{ text?, sampleId? }`
- `POST /api/bills` save
- `POST /api/forecast` `{ consumerId, extraKwh?, tempBiasC?, readingSoFar? }`
- `POST /api/tariff/calculate`
- `POST /api/audit`
- `POST /api/agent`
- `GET /api/alerts` `GET /api/reminders` `GET /api/agent-logs`
- `POST /api/complaints` `POST /api/complaints/:id/approve`

## Tests (must pass)

- tariff: 199, 200, 201 differ or are explicitly equal if the snapshot says so; unknown surcharge stays unknown; readings 100→308 over MF 1 = 208 units.
- audit: 208 units, 33 days, 30-day month, protected, rule applies → 189 and carry 19.
- forecast: seed 42 stable; extra kWh increases projection; temp bias changes projection.

## How to continue if THIS session also runs out

Update the checkpoint at the top of this file with: phases done, failing command, and the next file to edit. Do not restart finished modules.

## Done when

- `npm test` passes
- `npm run dev` works
- Sample bill 1 fills the dashboard
- Agent goal writes an alert or reminder with no API key
- Sample bill 2 audit shows 189 / 19
- Complaint stays draft until Approve
- Six screens exist

Start now. Implement Phase 1 completely, then continue through Phase 7 without waiting.

----- END PROMPT -----

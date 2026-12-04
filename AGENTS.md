# HaqGuard AI — agent boundaries

HaqGuard helps one Pakistani household with a traditional meter on ordinary PESCO residential non-ToU supply.

Goal: predict electricity cost before the bill arrives, warn if usage may cross 200 units, audit the bill with encoded NEPRA Consumer Service Manual rules, and save a real alert or reminder. Complaint text is a draft until the person approves it.

## Boundaries

- Original software. No custom hardware. No medical features.
- Electrical safety: never advise opening a meter, breaking a seal, or changing wiring.
- Privacy: bills stay in local SQLite. Do not send a bill image to a model unless the user turns that on. No hardcoded secrets. `.env` stays untracked.
- Regulatory: apply only rules in `data/csm-rules.json` and rates in `data/tariffs.json`. If a charge or category is missing, return `unknown`. Do not invent rupee amounts.
- Tariff scope is PESCO residential non-ToU. Mark every other category unsupported.
- Do not depend on a PITC or NEPRA developer API. Official sites are handoff links.
- Do not claim a complaint was filed unless the user records an official tracking number. The app does not submit complaints.
- Forecasts are estimates. With fewer than 3 history months, say confidence is low.
- Deterministic tariff math only. The model must not invent bill arithmetic.
- The runtime agent must call executable tools. A coding assistant writing the app is not the product agent.

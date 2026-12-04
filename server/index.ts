import cors from "cors";
import express from "express";
import type { ConsumerDraft, HealthResponse } from "../shared/types.ts";
import { getCurrentConsumer, saveHousehold } from "./consumers.ts";
import { databaseHealth } from "./database.ts";
import { extractLoosePdfText, listSamples, loadSample, parseBillText } from "./services/billParser.ts";
import { lookupReference } from "./services/pitc.ts";

const app = express();
const port = Number(process.env.PORT ?? 8787);

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  const db = databaseHealth();
  const body: HealthResponse = {
    ok: db.database === "ok",
    service: "haqguard",
    phase: 2,
    database: db.database,
    tables: db.tables,
    goal: "Predict the bill before it arrives, warn on the 200-unit line, and audit it against encoded NEPRA rules.",
  };
  res.status(body.ok ? 200 : 500).json(body);
});

app.get("/api/samples", (_req, res) => {
  res.json(listSamples());
});

app.post("/api/bills/parse", (req, res) => {
  const body = req.body as { sampleId?: string; text?: string; pdfBase64?: string };
  if (body.sampleId) {
    res.json(loadSample(body.sampleId));
    return;
  }
  const text = [
    body.text ?? "",
    body.pdfBase64 ? extractLoosePdfText(Buffer.from(body.pdfBase64, "base64")) : "",
  ].filter(Boolean).join("\n");
  res.json(parseBillText(text));
});

app.post("/api/reference", (req, res) => {
  const referenceNumber = String((req.body as { referenceNumber?: string }).referenceNumber ?? "");
  if (!referenceNumber.trim()) {
    res.status(400).json({ error: "Enter a reference number." });
    return;
  }
  res.json(lookupReference(referenceNumber));
});

app.get("/api/consumers/current", (_req, res) => {
  res.json(getCurrentConsumer());
});

app.post("/api/consumers", (req, res) => {
  try {
    const saved = saveHousehold(req.body as ConsumerDraft);
    res.status(201).json(saved);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the household." });
  }
});

app.listen(port, () => {
  console.log(`HaqGuard API listening on http://127.0.0.1:${port}`);
});

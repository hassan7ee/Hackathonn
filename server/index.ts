import cors from "cors";
import express from "express";
import type { ConsumerDraft, HealthResponse } from "../shared/types.ts";
import { getCurrentConsumer, saveHousehold } from "./consumers.ts";
import { databaseHealth } from "./database.ts";
import { extractLoosePdfText, listSamples, loadSample, parseBillText } from "./services/billParser.ts";
import { lookupReference } from "./services/pitc.ts";
import {
  auditCurrentBill,
  approveComplaint,
  createAgentLog,
  createAlert,
  createComplaint,
  createReminder,
  forecastCurrentConsumer,
  getAgentLogs,
  getAlerts,
  getComplaints,
  getReminders,
  setComplaintTracking,
  setReminderDone,
} from "./services/household.ts";

const app = express();
const port = Number(process.env.PORT ?? 8787);

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  const db = databaseHealth();
  const body: HealthResponse = {
    ok: db.database === "ok",
    service: "haqguard",
    phase: 4,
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

app.get("/api/forecast", (_req, res) => {
  const result = forecastCurrentConsumer();
  createAgentLog({ tool: "forecast.current", result, ok: true, planner: "deterministic-average" });
  res.json(result);
});

app.get("/api/audit", (_req, res) => {
  const result = auditCurrentBill();
  createAgentLog({ tool: "audit.current", result, ok: true, planner: "encoded-csm-rules" });
  res.json(result);
});

app.get("/api/alerts", (_req, res) => {
  res.json(getAlerts());
});

app.post("/api/alerts", (req, res) => {
  const body = req.body as { title?: string; body?: string; severity?: "info" | "warning" | "critical" };
  try {
    const alert = createAlert(body);
    res.status(201).json(alert);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the alert." });
  }
});

app.get("/api/reminders", (_req, res) => {
  res.json(getReminders());
});

app.post("/api/reminders", (req, res) => {
  const body = req.body as { title?: string; dueAt?: string; kind?: "bill-review" | "meter-check" | "other" };
  try {
    const reminder = createReminder(body);
    res.status(201).json(reminder);
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the reminder." });
  }
});

app.patch("/api/reminders/:id", (req, res) => {
  const done = Boolean((req.body as { done?: boolean }).done);
  res.json(setReminderDone(req.params.id, done));
});

app.get("/api/complaints", (_req, res) => {
  res.json(getComplaints());
});

app.post("/api/complaints", (req, res) => {
  try {
    res.status(201).json(createComplaint(req.body as { english?: string; urdu?: string; clauseId?: string }));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the complaint draft." });
  }
});

app.post("/api/complaints/:id/approve", (req, res) => {
  try {
    res.json(approveComplaint(req.params.id));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not approve the draft." });
  }
});

app.post("/api/complaints/:id/tracking", (req, res) => {
  try {
    res.json(setComplaintTracking(req.params.id, String((req.body as { trackingNumber?: string }).trackingNumber ?? "")));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the tracking number." });
  }
});

app.get("/api/agent-logs", (_req, res) => {
  res.json(getAgentLogs());
});

app.post("/api/agent-logs", (req, res) => {
  const body = req.body as { tool: string; args?: unknown; result?: unknown; ok?: boolean; planner?: string };
  try {
    res.status(201).json(createAgentLog(body));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the agent log." });
  }
});

app.listen(port, () => {
  console.log(`HaqGuard API listening on http://127.0.0.1:${port}`);
});

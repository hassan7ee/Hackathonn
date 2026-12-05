import cors from "cors";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { ConsumerDraft, EmailDeliveryStatus, HealthResponse } from "../shared/types.ts";
import { deleteCurrentHousehold, getCurrentConsumer, saveHousehold } from "./consumers.ts";
import {
  createDatabaseBackup,
  databaseHealth,
  databaseIntegrity,
  deleteDatabaseBackup,
  getDatabaseBackupPath,
  listDatabaseBackups,
  restoreDatabaseBackup,
} from "./database.ts";
import { extractLoosePdfText, listSamples, loadSample, parseBillText } from "./services/billParser.ts";
import { lookupReference } from "./services/pitc.ts";
import { getEmailProfile, saveEmailProfile } from "./profile.ts";
import { isSmtpConfigured, latestEmailDelivery, sendThresholdEmail } from "./services/thresholdEmail.ts";
import {
  auditCurrentBill,
  approveComplaint,
  createAgentLog,
  createAlert,
  createComplaint,
  createReminder,
  deleteAlert,
  deleteReminder,
  forecastCurrentConsumer,
  getAgentLogs,
  getAlerts,
  getComplaints,
  getReminders,
  setComplaintTracking,
  setReminderDone,
} from "./services/household.ts";

const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) process.loadEnvFile(envPath);

const app = express();
const port = Number(process.env.PORT ?? 8787);
const distDir = path.resolve(process.cwd(), "dist");

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.use(
  "/ocr/worker",
  express.static(path.resolve(process.cwd(), "node_modules", "tesseract.js", "dist")),
);
app.use(
  "/ocr/core",
  express.static(path.resolve(process.cwd(), "node_modules", "tesseract.js-core")),
);
app.use(
  "/ocr/lang",
  express.static(path.resolve(process.cwd(), "node_modules", "@tesseract.js-data", "eng")),
);

app.get("/api/health", (_req, res) => {
  const db = databaseHealth();
  const integrity = databaseIntegrity();
  const body: HealthResponse = {
    ok: db.database === "ok" && integrity.integrity === "ok" && integrity.foreignKeyViolations === 0,
    service: "haqguard",
    phase: 14,
    database: db.database,
    tables: db.tables,
    goal: "Predict the bill before it arrives, warn on the 200-unit line, and audit it against encoded NEPRA rules.",
  };
  res.status(body.ok ? 200 : 500).json(body);
});

app.get("/api/database/integrity", (_req, res) => {
  const result = databaseIntegrity();
  createAgentLog({
    tool: "database.integrity",
    result,
    ok: result.database === "ok" && result.integrity === "ok" && result.foreignKeyViolations === 0,
    planner: "sqlite-integrity-and-foreign-key-check",
  });
  res.status(result.database === "ok" && result.integrity === "ok" && result.foreignKeyViolations === 0 ? 200 : 500).json(result);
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

app.get("/api/profile", (_req, res) => {
  res.json(getEmailProfile());
});

app.put("/api/profile", (req, res) => {
  const body = req.body as { email?: unknown; emailAlerts?: unknown };
  if (typeof body.email !== "string" || typeof body.emailAlerts !== "boolean") {
    res.status(400).json({ error: "Provide an email address and email-alert preference." });
    return;
  }
  try {
    res.json(saveEmailProfile(body.email, body.emailAlerts));
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the email profile." });
  }
});

app.get("/api/email-delivery", (_req, res) => {
  res.json({
    smtpConfigured: isSmtpConfigured(),
    latest: latestEmailDelivery(),
  });
});

app.post("/api/consumers", async (req, res) => {
  try {
    const saved = saveHousehold(req.body as ConsumerDraft);
    let emailDelivery: EmailDeliveryStatus;
    try {
      emailDelivery = await sendThresholdEmail(saved, forecastCurrentConsumer());
    } catch (error) {
      console.error("HaqGuard could not process the threshold email notification.", error);
      emailDelivery = {
        status: "failed",
        message: "The bill was saved, but email notification status could not be recorded.",
      };
    }
    res.status(201).json({ ...saved, emailDelivery });
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : "Could not save the household." });
  }
});

app.delete("/api/consumers/current", (_req, res) => {
  try {
    const result = deleteCurrentHousehold();
    createAgentLog({
      tool: "household.reset",
      result,
      ok: true,
      planner: "local-privacy-reset",
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Could not reset the household.",
    });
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

app.delete("/api/alerts/:id", (req, res) => {
  try {
    res.json(deleteAlert(req.params.id));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Could not delete the alert." });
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

app.delete("/api/reminders/:id", (req, res) => {
  try {
    res.json(deleteReminder(req.params.id));
  } catch (error) {
    res.status(404).json({ error: error instanceof Error ? error.message : "Could not delete the reminder." });
  }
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

app.post("/api/backup", (_req, res) => {
  try {
    const backup = createDatabaseBackup();
    createAgentLog({
      tool: "database.backup",
      args: { backupName: backup.backupName },
      result: { backupCreated: true },
      ok: true,
      planner: "local-sqlite-copy",
    });
    res.status(201).json({ backupCreated: true, ...backup });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : "Could not create a database backup." });
  }
});

app.get("/api/backups", (_req, res) => {
  res.json(listDatabaseBackups());
});

app.get("/api/backups/:name", (req, res) => {
  const backupPath = getDatabaseBackupPath(req.params.name);
  if (!backupPath) {
    res.status(404).json({ error: "Backup not found." });
    return;
  }
  res.download(backupPath, req.params.name);
});

app.post("/api/backups/:name/restore", (req, res) => {
  try {
    const restored = restoreDatabaseBackup(req.params.name);
    createAgentLog({
      tool: "database.restore",
      args: { backupName: restored.backupName },
      result: { restored: true },
      ok: true,
      planner: "validated-local-sqlite-copy",
    });
    res.json(restored);
  } catch (error) {
    res.status(400).json({
      error: error instanceof Error ? error.message : "Could not restore the database backup.",
    });
  }
});

app.delete("/api/backups/:name", (req, res) => {
  try {
    const deleted = deleteDatabaseBackup(req.params.name);
    createAgentLog({
      tool: "database.backup-delete",
      args: { backupName: deleted.backupName },
      result: { deleted: true },
      ok: true,
      planner: "local-sqlite-backup-cleanup",
    });
    res.json(deleted);
  } catch (error) {
    res.status(404).json({
      error: error instanceof Error ? error.message : "Could not delete the database backup.",
    });
  }
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

const server = app.listen(port, () => {
  const db = databaseHealth();
  console.log(`HaqGuard listening on http://127.0.0.1:${port}`);
  const integrity = databaseIntegrity();
  console.log(`Database: ${db.database}; integrity: ${integrity.integrity}; foreign-key violations: ${integrity.foreignKeyViolations}; phase: 14`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down HaqGuard.`);
  server.close(() => process.exit(0));
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

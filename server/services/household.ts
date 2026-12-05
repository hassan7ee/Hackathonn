import fs from "node:fs";
import path from "node:path";
import type {
  AgentLog,
  AlertItem,
  AuditCheck,
  BillAudit,
  ComplaintDraft,
  Forecast,
  ReminderItem,
} from "../../shared/types.ts";
import { getCurrentConsumer } from "../consumers.ts";
import { getDb } from "../database.ts";

type CsmFile = { rules: Array<{ id: string; title: string; description: string }> };
type TariffFile = { status: "unknown" | "available"; bands: unknown[]; note: string };

function csmRules(): CsmFile {
  const file = path.resolve(process.cwd(), "data", "csm-rules.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as CsmFile;
}

function tariffs(): TariffFile {
  const file = path.resolve(process.cwd(), "data", "tariffs.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as TariffFile;
}

export function forecastCurrentConsumer(): Forecast {
  const consumer = getCurrentConsumer();
  if (!consumer) {
    return {
      supported: false,
      targetMonth: null,
      confidence: "low",
      historyMonths: 0,
      averageUnits: null,
      projectedUnits: null,
      projectedCostPkr: null,
      costStatus: "unknown",
      crosses200: false,
      thresholdUnits: 200,
      message: "Import and save a bill before forecasting usage.",
    };
  }

  const supported = consumer.disco === "PESCO"
    && consumer.category === "residential-non-tou"
    && consumer.meterType === "traditional";
  if (!supported) {
    return {
      supported: false,
      targetMonth: nextMonth(consumer.history),
      confidence: "low",
      historyMonths: consumer.history.length,
      averageUnits: null,
      projectedUnits: null,
      projectedCostPkr: null,
      costStatus: "unknown",
      crosses200: false,
      thresholdUnits: 200,
      message: "Unsupported category. Forecasting is limited to PESCO residential non-ToU with a traditional meter.",
    };
  }

  const recent = consumer.history.slice(-6);
  const average = recent.length
    ? recent.reduce((sum, month) => sum + month.units, 0) / recent.length
    : 0;
  const projectedUnits = recent.length ? Math.round(average * 10) / 10 : null;
  const crosses200 = projectedUnits !== null && projectedUnits > 200;
  const confidence = consumer.history.length >= 6
    ? "high"
    : consumer.history.length >= 3
      ? "medium"
      : "low";
  const sampleNote = consumer.history.length < 3
    ? " Confidence is low because fewer than 3 history months are saved."
    : "";

  return {
    supported: true,
    targetMonth: nextMonth(consumer.history),
    confidence,
    historyMonths: consumer.history.length,
    averageUnits: projectedUnits,
    projectedUnits,
    projectedCostPkr: null,
    costStatus: "unknown",
    crosses200,
    thresholdUnits: 200,
    message: projectedUnits === null
      ? "No usage history is available."
      : `${crosses200 ? "Expected usage may cross" : "Expected usage may stay below"} 200 kWh.${sampleNote} Rupee cost is unknown because no tariff rates are encoded.`,
  };
}

function nextMonth(history: Array<{ month: string }>): string | null {
  const latest = [...history].sort((a, b) => a.month.localeCompare(b.month)).at(-1);
  if (!latest) return null;
  const date = new Date(`${latest.month}-01T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString().slice(0, 7);
}

export function auditCurrentBill(): BillAudit {
  const consumer = getCurrentConsumer();
  if (!consumer) {
    return {
      supported: false,
      month: null,
      printedUnits: null,
      printedAmountPkr: null,
      checks: [{
        id: "household",
        title: "Saved household",
        status: "unknown",
        message: "Import and save a bill before running the audit.",
      }],
    };
  }

  const latest = [...consumer.history].sort((a, b) => a.month.localeCompare(b.month)).at(-1);
  const supported = consumer.disco === "PESCO"
    && consumer.category === "residential-non-tou"
    && consumer.meterType === "traditional";
  const tariff = tariffs();
  const checks: AuditCheck[] = csmRules().rules.map((rule) => {
    if (rule.id === "threshold-200") {
      const units = latest?.units ?? null;
      return {
        id: rule.id,
        title: rule.title,
        status: units !== null && units > 200 ? "warning" as const : "pass" as const,
        message: units === null
          ? "No billing units are available."
          : units > 200
            ? `The latest cycle used ${units} kWh, above the 200 kWh warning threshold.`
            : `The latest cycle used ${units} kWh, at or below the 200 kWh warning threshold.`,
      };
    }
    if (rule.id === "traditional-meter") {
      return {
        id: rule.id,
        title: rule.title,
        status: consumer.meterType === "traditional" ? "pass" as const : "unsupported" as const,
        message: consumer.meterType === "traditional"
          ? "Traditional meter scope is supported."
          : "This meter type is outside the supported scope.",
      };
    }
    return {
      id: rule.id,
      title: rule.title,
      status: consumer.category === "residential-non-tou" ? "pass" as const : "unsupported" as const,
      message: consumer.category === "residential-non-tou"
        ? "PESCO residential non-ToU scope is supported."
        : "This tariff category is unsupported.",
    };
  });

  checks.push({
    id: "tariff-rates",
    title: "Tariff and charge audit",
    status: tariff.status === "available" ? "unknown" : "unknown",
    message: tariff.note,
  });

  if (latest?.days !== undefined && latest.days > 31) {
    checks.push({
      id: "cycle-days",
      title: "Billing cycle length",
      status: "warning",
      message: `The latest bill records ${latest.days} days. Confirm the cycle dates and any pro-rata treatment on the printed bill.`,
    });
  }

  return {
    supported,
    month: latest?.month ?? null,
    printedUnits: latest?.units ?? null,
    printedAmountPkr: latest?.amount ?? null,
    checks,
  };
}

export function getAlerts(): AlertItem[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM alerts ORDER BY created_at DESC").all() as Array<{
    id: string; consumer_id: string | null; title: string; body: string; severity: AlertItem["severity"]; created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    consumerId: row.consumer_id,
    title: row.title,
    body: row.body,
    severity: row.severity,
    createdAt: row.created_at,
  }));
}

export function createAlert(input: { title?: string; body?: string; severity?: AlertItem["severity"] }): AlertItem {
  const title = input.title?.trim();
  const body = input.body?.trim();
  if (!title || !body) throw new Error("Alert title and body are required.");
  const consumer = getCurrentConsumer();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  getDb().prepare(
    "INSERT INTO alerts (id, consumer_id, title, body, severity, created_at) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(id, consumer?.id ?? null, title, body, input.severity ?? "info", now);
  return { id, consumerId: consumer?.id ?? null, title, body, severity: input.severity ?? "info", createdAt: now };
}

export function deleteAlert(id: string): { deleted: true } {
  const deleted = getDb().prepare("DELETE FROM alerts WHERE id = ?").run(id);
  if (deleted.changes === 0) throw new Error("Alert not found.");
  return { deleted: true };
}

export function getReminders(): ReminderItem[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM reminders ORDER BY due_at ASC").all() as Array<{
    id: string; consumer_id: string | null; title: string; due_at: string; kind: ReminderItem["kind"]; done: number; created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    consumerId: row.consumer_id,
    title: row.title,
    dueAt: row.due_at,
    kind: row.kind,
    done: row.done === 1,
    createdAt: row.created_at,
  }));
}

export function createReminder(input: { title?: string; dueAt?: string; kind?: ReminderItem["kind"] }): ReminderItem {
  const title = input.title?.trim();
  if (!title || !input.dueAt) throw new Error("Reminder title and due date are required.");
  if (Number.isNaN(Date.parse(input.dueAt))) throw new Error("Enter a valid reminder date and time.");
  if (!["bill-review", "meter-check", "other"].includes(input.kind ?? "bill-review")) {
    throw new Error("Unknown reminder type.");
  }
  const consumer = getCurrentConsumer();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  getDb().prepare(
    "INSERT INTO reminders (id, consumer_id, title, due_at, kind, done, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)",
  ).run(id, consumer?.id ?? null, title, input.dueAt, input.kind ?? "bill-review", now);
  return { id, consumerId: consumer?.id ?? null, title, dueAt: input.dueAt, kind: input.kind ?? "bill-review", done: false, createdAt: now };
}

export function setReminderDone(id: string, done: boolean): ReminderItem | null {
  getDb().prepare("UPDATE reminders SET done = ? WHERE id = ?").run(done ? 1 : 0, id);
  return getReminders().find((reminder) => reminder.id === id) ?? null;
}

export function deleteReminder(id: string): { deleted: true } {
  const deleted = getDb().prepare("DELETE FROM reminders WHERE id = ?").run(id);
  if (deleted.changes === 0) throw new Error("Reminder not found.");
  return { deleted: true };
}

export function getComplaints(): ComplaintDraft[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM complaints ORDER BY created_at DESC").all() as Array<{
    id: string; consumer_id: string; status: ComplaintDraft["status"]; english: string | null; urdu: string | null;
    clause_id: string | null; tracking_number: string | null; created_at: string; approved_at: string | null;
  }>;
  return rows.map((row) => ({
    id: row.id,
    consumerId: row.consumer_id,
    status: row.status,
    english: row.english,
    urdu: row.urdu,
    clauseId: row.clause_id,
    trackingNumber: row.tracking_number,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
  }));
}

export function createComplaint(input: { english?: string; urdu?: string; clauseId?: string }): ComplaintDraft {
  const consumer = getCurrentConsumer();
  if (!consumer) throw new Error("Save a household before creating a complaint draft.");
  if (!input.english?.trim() && !input.urdu?.trim()) {
    throw new Error("Add English or Urdu complaint text before saving.");
  }
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  getDb().prepare(
    "INSERT INTO complaints (id, consumer_id, status, english, urdu, clause_id, tracking_number, created_at, approved_at) VALUES (?, ?, 'draft', ?, ?, ?, NULL, ?, NULL)",
  ).run(id, consumer.id, input.english?.trim() || null, input.urdu?.trim() || null, input.clauseId?.trim() || null, now);
  return {
    id,
    consumerId: consumer.id,
    status: "draft",
    english: input.english?.trim() || null,
    urdu: input.urdu?.trim() || null,
    clauseId: input.clauseId?.trim() || null,
    trackingNumber: null,
    createdAt: now,
    approvedAt: null,
  };
}

export function approveComplaint(id: string): ComplaintDraft {
  const draft = getComplaints().find((item) => item.id === id);
  if (!draft) throw new Error("Complaint draft not found.");
  if (draft.status === "approved") return draft;
  const now = new Date().toISOString();
  getDb().prepare("UPDATE complaints SET status = 'approved', approved_at = ? WHERE id = ?").run(now, id);
  return { ...draft, status: "approved", approvedAt: now };
}

export function setComplaintTracking(id: string, trackingNumber: string): ComplaintDraft {
  const draft = getComplaints().find((item) => item.id === id);
  if (!draft) throw new Error("Complaint draft not found.");
  if (draft.status !== "approved") throw new Error("Approve the complaint draft before recording a tracking number.");
  const tracking = trackingNumber.trim();
  if (!tracking) throw new Error("Enter an official tracking number.");
  getDb().prepare("UPDATE complaints SET tracking_number = ? WHERE id = ?").run(tracking, id);
  return { ...draft, trackingNumber: tracking };
}

export function getAgentLogs(): AgentLog[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM agent_logs ORDER BY created_at DESC").all() as Array<{
    id: string; consumer_id: string | null; tool: string; args_json: string | null; result_json: string | null;
    ok: number; planner: string | null; created_at: string;
  }>;
  return rows.map((row) => ({
    id: row.id,
    consumerId: row.consumer_id,
    tool: row.tool,
    args: row.args_json ? JSON.parse(row.args_json) : null,
    result: row.result_json ? JSON.parse(row.result_json) : null,
    ok: row.ok === 1,
    planner: row.planner,
    createdAt: row.created_at,
  }));
}

export function createAgentLog(input: { tool: string; args?: unknown; result?: unknown; ok?: boolean; planner?: string }): AgentLog {
  const tool = input.tool?.trim();
  if (!tool) throw new Error("Tool name is required.");
  const consumer = getCurrentConsumer();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  getDb().prepare(
    "INSERT INTO agent_logs (id, consumer_id, tool, args_json, result_json, ok, planner, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    id,
    consumer?.id ?? null,
    tool,
    JSON.stringify(input.args ?? null),
    JSON.stringify(input.result ?? null),
    input.ok === false ? 0 : 1,
    input.planner?.trim() || null,
    now,
  );
  return {
    id,
    consumerId: consumer?.id ?? null,
    tool,
    args: input.args ?? null,
    result: input.result ?? null,
    ok: input.ok !== false,
    planner: input.planner?.trim() || null,
    createdAt: now,
  };
}

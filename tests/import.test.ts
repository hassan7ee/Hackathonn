import { expect, test } from "vitest";
import { deleteCurrentHousehold, getCurrentConsumer, saveHousehold } from "../server/consumers.ts";
import { loadSample, parseBillText } from "../server/services/billParser.ts";
import { lookupReference } from "../server/services/pitc.ts";
import { getEmailProfile, saveEmailProfile } from "../server/profile.ts";
import { sendThresholdEmail } from "../server/services/thresholdEmail.ts";
import {
  approveComplaint,
  auditCurrentBill,
  createAlert,
  createComplaint,
  createReminder,
  deleteAlert,
  deleteReminder,
  forecastCurrentConsumer,
  getAlerts,
  getReminders,
  setComplaintTracking,
} from "../server/services/household.ts";

const pasted = `
NAME: Amina Khan
REFERENCE: 1720012345678
CATEGORY: residential-non-tou
SANCTIONED LOAD KW: 2
CITY: Peshawar
PROTECTED: yes
2026-10 | 2026-10-31 | 100 | 220 | 1 | 120 | 31 | 3000 | 0
2026-11 | 2026-11-30 | 220 | 325 | 1 | 105 | 30 | 2550 | 0
`;

test("sample bill fills 12 months", () => {
  const draft = loadSample("peshawar-normal");
  expect(draft.history).toHaveLength(12);
  expect(draft.history[11]?.units).toBe(105);
  expect(draft.referenceNumber).toBe("1720012345678");
});

test("pasted bill text extracts readings and units", () => {
  const draft = parseBillText(pasted);
  expect(draft.name).toBe("Amina Khan");
  expect(draft.category).toBe("residential-non-tou");
  expect(draft.history.map((month) => month.units)).toEqual([120, 105]);
});

test("other tariff categories stay unsupported", () => {
  const draft = parseBillText("NAME: Shop\nCATEGORY: commercial\n2026-01 | 2026-01-31 | 1 | 50 | 1 | 49 | 31 | 1000 | 0");
  expect(draft.category).toBe("unsupported");
  expect(draft.warnings.join(" ")).toMatch(/unsupported/i);
});

test("reference lookup does not pretend the portal returned a bill", () => {
  const result = lookupReference("1720012345678");
  expect(result.retrieved).toBe(false);
  expect(result.portalUrl).toMatch(/^https:\/\//);
  expect(result.message).toMatch(/does not retrieve bill data/i);
});

test("saving the sample populates the current household", () => {
  const saved = saveHousehold(loadSample("peshawar-normal"));
  const current = getCurrentConsumer();
  expect(saved.history).toHaveLength(12);
  expect(current?.name).toBe("Amina Khan");
  expect(current?.history).toHaveLength(12);
  expect(current?.consecutiveMonthsAtOrBelow200).toBe(12);
});

test("forecast uses saved history and low confidence for fewer than 3 months", () => {
  saveHousehold({
    ...loadSample("peshawar-normal"),
    history: loadSample("peshawar-normal").history.slice(-2),
  });
  const forecast = forecastCurrentConsumer();
  expect(forecast.supported).toBe(true);
  expect(forecast.confidence).toBe("low");
  expect(forecast.message).toMatch(/confidence is low/i);
  expect(forecast.costStatus).toBe("unknown");
  expect(forecast.projectedUnits).not.toBeNull();
  expect(forecast.targetMonth).toBe("2026-12");
});

test("unsupported categories never receive a usage or cost prediction", () => {
  const draft = loadSample("peshawar-normal");
  saveHousehold({ ...draft, category: "unsupported" });
  const forecast = forecastCurrentConsumer();
  expect(forecast.supported).toBe(false);
  expect(forecast.projectedUnits).toBeNull();
  expect(forecast.projectedCostPkr).toBeNull();
  expect(forecast.costStatus).toBe("unknown");
});

test("email profile validates and persists a normalized local email", () => {
  expect(() => saveEmailProfile("not-an-email", true)).toThrow(/valid email/i);
  const profile = saveEmailProfile("  Household@Example.com ", false);
  expect(profile.email).toBe("household@example.com");
  expect(profile.emailAlerts).toBe(false);
  expect(getEmailProfile()?.email).toBe("household@example.com");
});

test("threshold email remains disabled for fictional sample bills", async () => {
  const draft = loadSample("peshawar-prorata");
  const consumer = saveHousehold({
    ...draft,
    history: draft.history.map((month) => ({ ...month, units: 250 })),
  });
  saveEmailProfile("household@example.com", true);
  const result = await sendThresholdEmail(consumer, forecastCurrentConsumer());
  expect(result.status).toBe("not-needed");
  expect(result.message).toMatch(/fictional sample/i);
});

test("threshold email reports missing SMTP configuration instead of claiming delivery", async () => {
  const priorHost = process.env.SMTP_HOST;
  const priorFrom = process.env.SMTP_FROM;
  const priorUser = process.env.SMTP_USER;
  const priorPass = process.env.SMTP_PASS;
  process.env.SMTP_HOST = "";
  process.env.SMTP_FROM = "";
  process.env.SMTP_USER = "";
  process.env.SMTP_PASS = "";
  try {
    const draft = loadSample("peshawar-normal");
    const consumer = saveHousehold({
      ...draft,
      fictional: false,
      history: draft.history.slice(-3).map((month) => ({ ...month, units: 250 })),
    });
    saveEmailProfile("household@example.com", true);
    const result = await sendThresholdEmail(consumer, forecastCurrentConsumer());
    expect(result.status).toBe("not-configured");
    expect(result.message).toMatch(/no email was sent/i);
    expect(result.targetMonth).toBe("2026-12");
    expect(result.projectedUnits).toBe(250);
  } finally {
    restoreEnv("SMTP_HOST", priorHost);
    restoreEnv("SMTP_FROM", priorFrom);
    restoreEnv("SMTP_USER", priorUser);
    restoreEnv("SMTP_PASS", priorPass);
  }
});

test("audit marks scope and tariff data without inventing rupee amounts", () => {
  saveHousehold(loadSample("peshawar-prorata"));
  const audit = auditCurrentBill();
  expect(audit.supported).toBe(true);
  expect(audit.printedUnits).toBe(208);
  expect(audit.checks.find((check) => check.id === "threshold-200")?.status).toBe("warning");
  expect(audit.checks.find((check) => check.id === "tariff-rates")?.status).toBe("unknown");
});

test("reminders persist in SQLite", () => {
  const reminder = createReminder({
    title: "Check next bill",
    dueAt: "2026-12-10T10:00:00",
    kind: "bill-review",
  });
  expect(getReminders().some((item) => item.id === reminder.id)).toBe(true);
});

test("complaint draft requires text and approval before tracking", () => {
  saveHousehold(loadSample("peshawar-normal"));
  expect(() => createComplaint({ english: " ", urdu: "" })).toThrow(/text/i);
  const draft = createComplaint({ english: "Please review the latest bill." });
  expect(draft.status).toBe("draft");
  expect(() => setComplaintTracking(draft.id, "PESCO-123")).toThrow(/approve/i);
  const approved = approveComplaint(draft.id);
  expect(approved.status).toBe("approved");
  expect(approved.approvedAt).not.toBeNull();
  expect(setComplaintTracking(draft.id, "PESCO-123").trackingNumber).toBe("PESCO-123");
});

test("household save rejects duplicate and invalid billing history", () => {
  const base = loadSample("peshawar-normal");
  expect(() => saveHousehold({
    ...base,
    history: [
      { month: "2026-10", multiplyingFactor: 1, units: 100 },
      { month: "2026-10", multiplyingFactor: 1, units: 105 },
    ],
  })).toThrow(/more than once/i);

  expect(() => saveHousehold({
    ...base,
    history: [{ month: "oct-2026", multiplyingFactor: 1, units: 100 }],
  })).toThrow(/YYYY-MM/i);

  expect(() => saveHousehold({
    ...base,
    history: [{ month: "2026-10", multiplyingFactor: 0, units: 100 }],
  })).toThrow(/multiplying factor/i);

  expect(() => saveHousehold({
    ...base,
    history: [{ month: "2026-10", multiplyingFactor: 1, units: -5 }],
  })).toThrow(/invalid units/i);
});

test("privacy reset removes the saved household and its dependent data", () => {
  saveHousehold(loadSample("peshawar-normal"));
  expect(getCurrentConsumer()).not.toBeNull();
  expect(deleteCurrentHousehold()).toEqual({ deleted: true });
  expect(getCurrentConsumer()).toBeNull();
});

test("saved alerts and reminders can be deleted", () => {
  const alert = createAlert({ title: "Test alert", body: "Test body", severity: "info" });
  const reminder = createReminder({
    title: "Test reminder",
    dueAt: "2026-12-20T10:00:00",
    kind: "other",
  });

  expect(getAlerts().some((item) => item.id === alert.id)).toBe(true);
  expect(getReminders().some((item) => item.id === reminder.id)).toBe(true);
  expect(deleteAlert(alert.id)).toEqual({ deleted: true });
  expect(deleteReminder(reminder.id)).toEqual({ deleted: true });
  expect(getAlerts().some((item) => item.id === alert.id)).toBe(false);
  expect(getReminders().some((item) => item.id === reminder.id)).toBe(false);
  expect(() => deleteAlert("missing-alert")).toThrow(/not found/i);
  expect(() => deleteReminder("missing-reminder")).toThrow(/not found/i);
});

function restoreEnv(name: string, value: string | undefined): void {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

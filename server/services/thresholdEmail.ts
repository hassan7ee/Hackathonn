import { randomUUID } from "node:crypto";
import nodemailer from "nodemailer";
import type { Consumer, EmailDeliveryStatus, Forecast } from "../../shared/types.ts";
import { getEmailProfile } from "../profile.ts";
import { getDb } from "../database.ts";

type NotificationRow = {
  status: EmailDeliveryStatus["status"];
  message: string;
  target_month: string;
  projected_units: number;
};

function smtpSettings(): {
  host: string;
  port: number;
  secure: boolean;
  from: string;
  user?: string;
  password?: string;
} | null {
  const host = process.env.SMTP_HOST?.trim();
  const from = process.env.SMTP_FROM?.trim();
  const port = Number(process.env.SMTP_PORT ?? "587");
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535) return null;

  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASS;
  if ((user && !password) || (!user && password)) return null;
  return {
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    from,
    user: user || undefined,
    password: password || undefined,
  };
}

export function isSmtpConfigured(): boolean {
  return smtpSettings() !== null;
}

export function latestEmailDelivery(): EmailDeliveryStatus | null {
  const profile = getEmailProfile();
  if (!profile) return null;
  const row = getDb().prepare(
    `SELECT status, message, target_month, projected_units FROM email_notifications
     WHERE recipient = ?
       AND consumer_id = (SELECT id FROM consumers ORDER BY created_at DESC LIMIT 1)
     ORDER BY updated_at DESC LIMIT 1`,
  ).get(profile.email) as NotificationRow | undefined;
  if (!row) return null;
  return {
    status: row.status,
    message: row.message,
    targetMonth: row.target_month,
    projectedUnits: row.projected_units,
  };
}

export async function sendThresholdEmail(
  consumer: Consumer,
  forecast: Forecast,
): Promise<EmailDeliveryStatus> {
  const targetMonth = forecast.targetMonth ?? undefined;
  const projectedUnits = forecast.projectedUnits ?? undefined;
  const makeStatus = (
    status: EmailDeliveryStatus["status"],
    message: string,
  ): EmailDeliveryStatus => ({ status, message, targetMonth, projectedUnits });

  if (!forecast.supported || !forecast.crosses200 || !targetMonth || projectedUnits === undefined) {
    return makeStatus("not-needed", "The current estimate does not cross the 200 kWh warning threshold.");
  }
  if (consumer.fictional) {
    return makeStatus("not-needed", "No email was sent for fictional sample bill data.");
  }

  const profile = getEmailProfile();
  if (!profile?.emailAlerts) {
    return makeStatus("not-enabled", "Email threshold alerts are not enabled for this profile.");
  }

  const db = getDb();
  const prior = db.prepare(
    `SELECT status, message, target_month, projected_units FROM email_notifications
     WHERE consumer_id = ? AND target_month = ? AND recipient = ?`,
  ).get(consumer.id, targetMonth, profile.email) as NotificationRow | undefined;
  if (prior?.status === "sent") {
    return makeStatus("already-sent", `The ${targetMonth} threshold notice was already accepted by the mail server.`);
  }

  const settings = smtpSettings();
  if (!settings) {
    const message = "SMTP is not configured. Add valid SMTP settings to .env; no email was sent.";
    recordNotification(consumer.id, targetMonth, profile.email, projectedUnits, "not-configured", message);
    return makeStatus("not-configured", message);
  }

  const monthNumber = Number(targetMonth.slice(5, 7));
  const seasonalNote = monthNumber >= 4 && monthNumber <= 9
    ? " This estimate is for a summer billing month."
    : "";
  const message = [
    `HaqGuard estimates ${projectedUnits} kWh for ${targetMonth}, based on saved bill history (${forecast.confidence} confidence).`,
    `This is an estimate, not a bill. It may exceed the 200 kWh warning threshold.${seasonalNote}`,
    "Applicable charges may change depending on current official tariffs and consumer eligibility. The exact rupee amount is unknown; HaqGuard does not estimate additional charges.",
  ].join("\n\n");

  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: settings.user && settings.password
      ? { user: settings.user, pass: settings.password }
      : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  let result: Awaited<ReturnType<typeof transport.sendMail>>;
  try {
    result = await transport.sendMail({
      from: settings.from,
      to: profile.email,
      subject: `HaqGuard usage estimate: possible 200 kWh threshold crossing for ${targetMonth}`,
      text: message,
    });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "SMTP delivery failed.";
    recordNotification(consumer.id, targetMonth, profile.email, projectedUnits, "failed", "Email was not sent. Check SMTP settings and server logs.");
    console.error(`HaqGuard SMTP delivery failed: ${messageText}`);
    return makeStatus("failed", "Email was not sent. Check SMTP settings and the server log.");
  }

  const accepted = result.accepted.some((recipient) =>
    typeof recipient === "string"
      ? recipient.toLowerCase() === profile.email
      : recipient.address.toLowerCase() === profile.email,
  );
  if (!accepted) {
    const status = "The SMTP server did not accept the recipient address.";
    recordNotification(consumer.id, targetMonth, profile.email, projectedUnits, "failed", status);
    return makeStatus("failed", "The SMTP server did not accept the recipient address.");
  }
  recordNotification(consumer.id, targetMonth, profile.email, projectedUnits, "sent", "Accepted by the configured SMTP server.");
  return makeStatus("sent", "The SMTP server accepted the threshold notice.");
}

function recordNotification(
  consumerId: string,
  targetMonth: string,
  recipient: string,
  projectedUnits: number,
  status: EmailDeliveryStatus["status"],
  message: string,
): void {
  const now = new Date().toISOString();
  getDb().prepare(
    `INSERT INTO email_notifications (
      id, consumer_id, target_month, recipient, projected_units, status, message, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(consumer_id, target_month, recipient) DO UPDATE SET
      projected_units = excluded.projected_units,
      status = excluded.status,
      message = excluded.message,
      updated_at = excluded.updated_at`,
  ).run(randomUUID(), consumerId, targetMonth, recipient, projectedUnits, status, message, now, now);
}

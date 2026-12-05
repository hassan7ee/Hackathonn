import type { EmailProfile } from "../shared/types.ts";
import { getDb } from "./database.ts";

type ProfileRow = {
  email: string;
  email_alerts: number;
  created_at: string;
  updated_at: string;
};

export function getEmailProfile(): EmailProfile | null {
  const row = getDb().prepare("SELECT * FROM user_profile WHERE id = 1").get() as ProfileRow | undefined;
  if (!row) return null;
  return {
    email: row.email,
    emailAlerts: row.email_alerts === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function saveEmailProfile(emailInput: string, emailAlerts: boolean): EmailProfile {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  const db = getDb();
  const current = getEmailProfile();
  const now = new Date().toISOString();
  const createdAt = current?.createdAt ?? now;
  db.prepare(
    `INSERT INTO user_profile (id, email, email_alerts, created_at, updated_at)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       email = excluded.email,
       email_alerts = excluded.email_alerts,
       updated_at = excluded.updated_at`,
  ).run(email, emailAlerts ? 1 : 0, createdAt, now);

  return {
    email,
    emailAlerts,
    createdAt,
    updatedAt: now,
  };
}

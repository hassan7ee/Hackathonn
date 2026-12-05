import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dataDir = path.resolve(process.cwd(), "data");
const dbPath = process.env.HAQGUARD_DB ?? path.join(dataDir, "haqguard.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS consumers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  reference_number TEXT,
  disco TEXT NOT NULL DEFAULT 'PESCO',
  category TEXT NOT NULL DEFAULT 'residential-non-tou',
  sanctioned_load_kw REAL,
  protected_eligible INTEGER,
  consecutive_months_at_or_below_200 INTEGER,
  meter_type TEXT NOT NULL DEFAULT 'traditional',
  city TEXT NOT NULL DEFAULT 'Peshawar',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  consumer_id TEXT NOT NULL,
  month TEXT,
  amount REAL,
  adjustments REAL,
  raw_json TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (consumer_id) REFERENCES consumers(id)
);

CREATE TABLE IF NOT EXISTS readings (
  id TEXT PRIMARY KEY,
  consumer_id TEXT NOT NULL,
  month TEXT NOT NULL,
  reading_date TEXT,
  previous_reading REAL,
  current_reading REAL,
  multiplying_factor REAL NOT NULL DEFAULT 1,
  units REAL NOT NULL,
  days INTEGER,
  amount REAL,
  adjustments REAL,
  FOREIGN KEY (consumer_id) REFERENCES consumers(id)
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  consumer_id TEXT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY,
  consumer_id TEXT,
  title TEXT NOT NULL,
  due_at TEXT NOT NULL,
  kind TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_logs (
  id TEXT PRIMARY KEY,
  consumer_id TEXT,
  tool TEXT NOT NULL,
  args_json TEXT,
  result_json TEXT,
  ok INTEGER NOT NULL,
  planner TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  consumer_id TEXT NOT NULL,
  status TEXT NOT NULL,
  english TEXT,
  urdu TEXT,
  clause_id TEXT,
  tracking_number TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT
);
`;

let database: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (database) return database;
  fs.mkdirSync(dataDir, { recursive: true });
  database = new DatabaseSync(dbPath);
  database.exec(SCHEMA);
  return database;
}

export function databaseHealth(): { database: "ok" | "error"; tables: string[] } {
  try {
    const db = getDb();
    const rows = db.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    ).all() as { name: string }[];
    db.prepare("SELECT 1 AS ok").get();
    return { database: "ok", tables: rows.map((row) => row.name) };
  } catch {
    return { database: "error", tables: [] };
  }
}

export function createDatabaseBackup(): { backupName: string; backupPath: string } {
  const dbPath = process.env.HAQGUARD_DB ?? path.resolve(process.cwd(), "data", "haqguard.db");
  if (!fs.existsSync(dbPath)) {
    throw new Error("SQLite database was not found.");
  }
  const backupDir = path.resolve(process.cwd(), "data", "backups");
  fs.mkdirSync(backupDir, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupName = `haqguard-${timestamp}.db`;
  const backupPath = path.join(backupDir, backupName);
  fs.copyFileSync(dbPath, backupPath);
  return { backupName, backupPath };
}

export function listDatabaseBackups(): { backupName: string; createdAt: string; sizeBytes: number }[] {
  const backupDir = path.resolve(process.cwd(), "data", "backups");
  if (!fs.existsSync(backupDir)) return [];

  return fs.readdirSync(backupDir)
    .filter((name) => /^haqguard-.+\.db$/.test(name))
    .map((backupName) => {
      const backupPath = path.join(backupDir, backupName);
      const stat = fs.statSync(backupPath);
      return {
        backupName,
        createdAt: stat.mtime.toISOString(),
        sizeBytes: stat.size,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getDatabaseBackupPath(backupName: string): string | null {
  if (!/^haqguard-.+\.db$/.test(backupName)) return null;
  const backupDir = path.resolve(process.cwd(), "data", "backups");
  const backupPath = path.join(backupDir, backupName);
  return fs.existsSync(backupPath) ? backupPath : null;
}

export function restoreDatabaseBackup(backupName: string): { backupName: string; restored: true } {
  const backupPath = getDatabaseBackupPath(backupName);
  if (!backupPath) throw new Error("Backup not found.");

  const dbPath = process.env.HAQGUARD_DB ?? path.resolve(process.cwd(), "data", "haqguard.db");
  const restorePath = `${dbPath}.restore-${process.pid}`;

  closeDatabase();
  try {
    fs.copyFileSync(backupPath, restorePath);
    fs.copyFileSync(restorePath, dbPath);
  } finally {
    if (fs.existsSync(restorePath)) fs.unlinkSync(restorePath);
  }

  const restoredDb = getDb();
  const integrity = restoredDb.prepare("PRAGMA integrity_check").get() as { integrity_check: string } | undefined;
  if (integrity?.integrity_check !== "ok") {
    throw new Error("The selected backup failed SQLite integrity validation.");
  }

  return { backupName, restored: true };
}

export function closeDatabase(): void {
  if (!database) return;
  database.close();
  database = null;
}

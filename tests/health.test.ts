import { expect, test } from "vitest";
import fs from "node:fs";
import {
  createDatabaseBackup,
  databaseHealth,
  deleteDatabaseBackup,
  databaseIntegrity,
  getDatabaseBackupPath,
  listDatabaseBackups,
  restoreDatabaseBackup,
} from "../server/database.ts";

test("sqlite schema is created", () => {
  const health = databaseHealth();
  expect(health.database).toBe("ok");
  expect(health.tables).toEqual(
    expect.arrayContaining([
      "consumers",
      "bills",
      "readings",
      "alerts",
      "reminders",
      "agent_logs",
      "complaints",
      "user_profile",
      "email_notifications",
    ]),
  );
});

test("sqlite backup creates a local copy", () => {
  const backup = createDatabaseBackup();
  expect(backup.backupName).toMatch(/^haqguard-.+\.db$/);
  expect(fs.existsSync(backup.backupPath)).toBe(true);
  expect(listDatabaseBackups().some((item) => item.backupName === backup.backupName)).toBe(true);
  expect(getDatabaseBackupPath(backup.backupName)).toBe(backup.backupPath);
  expect(getDatabaseBackupPath("../../haqguard.db")).toBeNull();
});

test("sqlite backup restore validates and restores a local copy", () => {
  const backup = createDatabaseBackup();
  expect(restoreDatabaseBackup(backup.backupName)).toEqual({
    backupName: backup.backupName,
    restored: true,
  });
  expect(databaseHealth().database).toBe("ok");
});

test("corrupt backup restore leaves the live database usable", () => {
  const corruptName = "haqguard-test-corrupt.db";
  const corruptPath = getDatabaseBackupPath(corruptName);
  const backupDir = fs.existsSync("data/backups") ? "data/backups" : "data";
  const targetPath = corruptPath ?? `${backupDir}/${corruptName}`;
  fs.mkdirSync(backupDir, { recursive: true });
  fs.writeFileSync(targetPath, "not a sqlite database");

  try {
    expect(() => restoreDatabaseBackup(corruptName)).toThrow(/integrity/i);
  } finally {
    if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
  }
  expect(databaseHealth().database).toBe("ok");
});

test("sqlite backup delete removes only a named local backup", () => {
  const backup = createDatabaseBackup();
  expect(deleteDatabaseBackup(backup.backupName)).toEqual({
    backupName: backup.backupName,
    deleted: true,
  });
  expect(fs.existsSync(backup.backupPath)).toBe(false);
  expect(() => deleteDatabaseBackup("../../haqguard.db")).toThrow(/not found/i);
});

test("sqlite integrity check reports a healthy local database", () => {
  const integrity = databaseIntegrity();
  expect(integrity.database).toBe("ok");
  expect(integrity.integrity).toBe("ok");
  expect(integrity.foreignKeyViolations).toBe(0);
  expect(integrity.backupCount).toBeGreaterThanOrEqual(0);
});

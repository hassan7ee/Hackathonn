import { expect, test } from "vitest";
import fs from "node:fs";
import {
  createDatabaseBackup,
  databaseHealth,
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

import { expect, test } from "vitest";
import fs from "node:fs";
import { createDatabaseBackup, databaseHealth } from "../server/database.ts";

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
});

import { expect, test } from "vitest";
import { databaseHealth } from "../server/database.ts";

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

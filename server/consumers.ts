import type { BillingMonth, Consumer, ConsumerDraft } from "../shared/types.ts";
import { getDb } from "./database.ts";

type ConsumerRow = {
  id: string;
  name: string;
  reference_number: string | null;
  disco: "PESCO";
  category: Consumer["category"];
  sanctioned_load_kw: number | null;
  protected_eligible: number | null;
  consecutive_months_at_or_below_200: number | null;
  meter_type: "traditional";
  city: string;
  bill_note: string | null;
  fictional: number | null;
};

type ReadingRow = {
  month: string;
  reading_date: string | null;
  previous_reading: number | null;
  current_reading: number | null;
  multiplying_factor: number;
  units: number;
  days: number | null;
  amount: number | null;
  adjustments: number | null;
};

export function saveHousehold(draft: ConsumerDraft): Consumer {
  if (!draft.name.trim()) {
    throw new Error("Consumer name is required.");
  }
  if (draft.history.length === 0) {
    throw new Error("Add at least one billing month before saving.");
  }

  const history = [...draft.history].sort((a, b) => a.month.localeCompare(b.month));
  const consecutive = consecutiveAtOrBelow200(history);
  const consumer: Consumer = {
    id: crypto.randomUUID(),
    name: draft.name.trim(),
    referenceNumber: draft.referenceNumber?.trim() || undefined,
    disco: "PESCO",
    category: draft.category,
    sanctionedLoadKw: draft.sanctionedLoadKw,
    protectedEligible: draft.protectedEligible,
    consecutiveMonthsAtOrBelow200: consecutive,
    meterType: "traditional",
    city: draft.city.trim() || "Peshawar",
    history,
    billNote: draft.billNote,
    fictional: draft.fictional,
  };

  const db = getDb();
  const latest = history[history.length - 1];
  db.exec("BEGIN");
  try {
    db.exec("DELETE FROM readings");
    db.exec("DELETE FROM bills");
    db.exec("DELETE FROM consumers");
    db.prepare(
      `INSERT INTO consumers (
        id, name, reference_number, disco, category, sanctioned_load_kw, protected_eligible,
        consecutive_months_at_or_below_200, meter_type, city, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      consumer.id,
      consumer.name,
      consumer.referenceNumber ?? null,
      consumer.disco,
      consumer.category,
      consumer.sanctionedLoadKw ?? null,
      boolToSql(consumer.protectedEligible),
      consecutive,
      consumer.meterType,
      consumer.city,
      new Date().toISOString(),
    );
    const insertReading = db.prepare(
      `INSERT INTO readings (
        id, consumer_id, month, reading_date, previous_reading, current_reading,
        multiplying_factor, units, days, amount, adjustments
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const month of history) {
      insertReading.run(
        crypto.randomUUID(),
        consumer.id,
        month.month,
        month.readingDate ?? null,
        month.previousReading ?? null,
        month.currentReading ?? null,
        month.multiplyingFactor,
        month.units,
        month.days ?? null,
        month.amount ?? null,
        month.adjustments ?? null,
      );
    }
    db.prepare(
      `INSERT INTO bills (id, consumer_id, month, amount, adjustments, raw_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      crypto.randomUUID(),
      consumer.id,
      latest.month,
      latest.amount ?? null,
      latest.adjustments ?? null,
      JSON.stringify({ billNote: consumer.billNote ?? null, fictional: Boolean(consumer.fictional) }),
      new Date().toISOString(),
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  return consumer;
}

export function getCurrentConsumer(): Consumer | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM consumers ORDER BY created_at DESC LIMIT 1").get() as ConsumerRow | undefined;
  if (!row) return null;
  const readings = db.prepare(
    "SELECT * FROM readings WHERE consumer_id = ? ORDER BY month ASC",
  ).all(row.id) as ReadingRow[];
  const bill = db.prepare(
    "SELECT raw_json FROM bills WHERE consumer_id = ? ORDER BY created_at DESC LIMIT 1",
  ).get(row.id) as { raw_json: string | null } | undefined;
  const raw = bill?.raw_json ? (JSON.parse(bill.raw_json) as { billNote?: string | null; fictional?: boolean }) : {};
  return {
    id: row.id,
    name: row.name,
    referenceNumber: row.reference_number ?? undefined,
    disco: "PESCO",
    category: row.category,
    sanctionedLoadKw: row.sanctioned_load_kw ?? undefined,
    protectedEligible: sqlToBool(row.protected_eligible),
    consecutiveMonthsAtOrBelow200: row.consecutive_months_at_or_below_200 ?? undefined,
    meterType: "traditional",
    city: row.city,
    history: readings.map(toMonth),
    billNote: raw.billNote ?? undefined,
    fictional: raw.fictional,
  };
}

function toMonth(row: ReadingRow): BillingMonth {
  return {
    month: row.month,
    readingDate: row.reading_date ?? undefined,
    previousReading: row.previous_reading ?? undefined,
    currentReading: row.current_reading ?? undefined,
    multiplyingFactor: row.multiplying_factor,
    units: row.units,
    days: row.days ?? undefined,
    amount: row.amount ?? undefined,
    adjustments: row.adjustments ?? undefined,
  };
}

function consecutiveAtOrBelow200(history: BillingMonth[]): number {
  let count = 0;
  for (const month of [...history].reverse()) {
    if (month.units > 200) break;
    count += 1;
  }
  return count;
}

function boolToSql(value: boolean | null): number | null {
  if (value === null) return null;
  return value ? 1 : 0;
}

function sqlToBool(value: number | null): boolean | null {
  if (value === null) return null;
  return value === 1;
}

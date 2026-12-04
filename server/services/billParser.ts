import fs from "node:fs";
import path from "node:path";
import type { BillingMonth, ConsumerCategory, ConsumerDraft } from "../../shared/types.ts";

type SampleFile = { bills: Array<ConsumerDraft & { id: string }> };

const samplePath = path.resolve(process.cwd(), "data", "sample-bills.json");

function emptyDraft(warnings: string[]): ConsumerDraft {
  return {
    name: "",
    disco: "PESCO",
    category: "residential-non-tou",
    meterType: "traditional",
    city: "Peshawar",
    protectedEligible: null,
    history: [],
    warnings,
  };
}

export function listSamples(): Array<{ id: string; name: string; fictional: boolean }> {
  return readSamples().map((bill) => ({
    id: bill.id,
    name: bill.name,
    fictional: Boolean(bill.fictional),
  }));
}

export function loadSample(sampleId: string): ConsumerDraft {
  const bill = readSamples().find((item) => item.id === sampleId);
  if (!bill) {
    return emptyDraft([`Unknown sample bill "${sampleId}".`]);
  }
  const { id: _id, ...draft } = bill;
  return {
    ...draft,
    warnings: draft.fictional ? ["This is a fictional sample bill for the demo."] : [],
    history: draft.history.map(normalizeMonth),
  };
}

export function parseBillText(text: string): ConsumerDraft {
  const source = text.replace(/^\uFEFF/, "").trim();
  if (!source) {
    return emptyDraft(["No bill text found. Paste the bill, or load a sample."]);
  }

  const warnings: string[] = [];
  const name = field(source, "NAME") ?? "";
  const referenceNumber = field(source, "REFERENCE") ?? field(source, "REF");
  const city = field(source, "CITY") ?? "Peshawar";
  const loadRaw = field(source, "SANCTIONED LOAD KW") ?? field(source, "SANCTIONED LOAD");
  const category = categoryFrom(source, warnings);
  const protectedEligible = protectedFrom(field(source, "PROTECTED"));
  const billNote = field(source, "NOTE");
  const history = historyFrom(source, warnings);

  if (!name) warnings.push("Consumer name was not found. Add it before saving.");
  if (history.length === 0) warnings.push("No billing months found. Add at least one month.");

  return {
    name,
    referenceNumber,
    disco: "PESCO",
    category,
    sanctionedLoadKw: loadRaw ? Number(loadRaw) : undefined,
    city,
    meterType: "traditional",
    protectedEligible,
    billNote,
    history,
    warnings,
    fictional: /fictional/i.test(source),
  };
}

export function extractLoosePdfText(bytes: Buffer): string {
  const raw = bytes.toString("latin1");
  const parts: string[] = [];
  for (const match of raw.matchAll(/\(([^()\\]{2,200})\)/g)) {
    const text = match[1].replace(/\\n/g, "\n").trim();
    if (text) parts.push(text);
  }
  return parts.join("\n");
}

function readSamples(): Array<ConsumerDraft & { id: string }> {
  const parsed = JSON.parse(fs.readFileSync(samplePath, "utf8")) as SampleFile;
  return parsed.bills;
}

function field(source: string, label: string): string | undefined {
  const match = source.match(new RegExp(`^${label}\\s*:\\s*(.+)$`, "im"));
  return match?.[1]?.trim();
}

function categoryFrom(source: string, warnings: string[]): ConsumerCategory {
  const value = (field(source, "CATEGORY") ?? "").toLowerCase();
  if (value === "residential-non-tou" || value === "residential") return "residential-non-tou";
  if (/commercial|industrial|agricultural|tou|temporary/.test(value)) {
    warnings.push("This tariff category is unsupported. HaqGuard currently covers PESCO residential non-ToU only.");
    return "unsupported";
  }
  warnings.push("Tariff category was not recognized. It is marked unsupported until you correct it.");
  return "unsupported";
}

function protectedFrom(value: string | undefined): boolean | null {
  if (!value) return null;
  if (/^(yes|true|protected)$/i.test(value)) return true;
  if (/^(no|false|unprotected)$/i.test(value)) return false;
  return null;
}

function historyFrom(source: string, warnings: string[]): BillingMonth[] {
  const months: BillingMonth[] = [];
  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!/^\d{4}-\d{2}\b/.test(trimmed)) continue;
    const cells = trimmed.split("|").map((cell) => cell.trim());
    if (cells.length < 6) {
      warnings.push(`Could not read history line "${trimmed}".`);
      continue;
    }
    const [month, readingDate, previous, current, factor, unitsCell, daysCell, amountCell, adjustmentCell] = cells;
    const multiplyingFactor = numberOr(factor, 1);
    const previousReading = optionalNumber(previous);
    const currentReading = optionalNumber(current);
    let units = optionalNumber(unitsCell);
    if (units === undefined && previousReading !== undefined && currentReading !== undefined) {
      units = (currentReading - previousReading) * multiplyingFactor;
    }
    if (units === undefined || Number.isNaN(units)) {
      warnings.push(`Month ${month} has no units.`);
      continue;
    }
    months.push(
      normalizeMonth({
        month,
        readingDate: readingDate || undefined,
        previousReading,
        currentReading,
        multiplyingFactor,
        units,
        days: optionalNumber(daysCell),
        amount: optionalNumber(amountCell),
        adjustments: optionalNumber(adjustmentCell),
      }),
    );
  }
  return months.sort((a, b) => a.month.localeCompare(b.month));
}

function normalizeMonth(month: BillingMonth): BillingMonth {
  const factor = month.multiplyingFactor || 1;
  let units = month.units;
  if (
    month.previousReading !== undefined &&
    month.currentReading !== undefined &&
    month.currentReading >= month.previousReading
  ) {
    units = (month.currentReading - month.previousReading) * factor;
  }
  return { ...month, multiplyingFactor: factor, units };
}

function optionalNumber(value: string | undefined): number | undefined {
  if (!value || value === "-" ) return undefined;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function numberOr(value: string | undefined, fallback: number): number {
  return optionalNumber(value) ?? fallback;
}

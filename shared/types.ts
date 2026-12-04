export type BillingMonth = {
  month: string;
  readingDate?: string;
  previousReading?: number;
  currentReading?: number;
  multiplyingFactor: number;
  units: number;
  days?: number;
  amount?: number;
  adjustments?: number;
  exported?: boolean;
};

export type Consumer = {
  id: string;
  name: string;
  referenceNumber?: string;
  disco: "PESCO";
  category: "residential-non-tou";
  sanctionedLoadKw?: number;
  protectedEligible: boolean | null;
  consecutiveMonthsAtOrBelow200?: number;
  meterType: "traditional";
  city: string;
  history: BillingMonth[];
};

export type HealthResponse = {
  ok: boolean;
  service: "haqguard";
  phase: 1;
  database: "ok" | "error";
  tables: string[];
  goal: string;
};

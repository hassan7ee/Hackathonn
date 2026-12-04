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

export type ConsumerCategory = "residential-non-tou" | "unsupported";

export type Consumer = {
  id: string;
  name: string;
  referenceNumber?: string;
  disco: "PESCO";
  category: ConsumerCategory;
  sanctionedLoadKw?: number;
  protectedEligible: boolean | null;
  consecutiveMonthsAtOrBelow200?: number;
  meterType: "traditional";
  city: string;
  history: BillingMonth[];
  billNote?: string;
  fictional?: boolean;
};

export type ConsumerDraft = Omit<Consumer, "id" | "consecutiveMonthsAtOrBelow200"> & {
  warnings: string[];
};

export type HealthResponse = {
  ok: boolean;
  service: "haqguard";
  phase: number;
  database: "ok" | "error";
  tables: string[];
  goal: string;
};

export type ReferenceLookup = {
  retrieved: false;
  message: string;
  portalUrl: string;
  referenceNumber: string;
};

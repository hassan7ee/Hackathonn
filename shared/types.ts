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

export type EmailProfile = {
  email: string;
  emailAlerts: boolean;
  createdAt: string;
  updatedAt: string;
};

export type EmailDeliveryStatus = {
  status: "sent" | "already-sent" | "not-configured" | "not-enabled" | "not-needed" | "failed";
  message: string;
  targetMonth?: string;
  projectedUnits?: number;
};

export type ReferenceLookup = {
  retrieved: false;
  message: string;
  portalUrl: string;
  referenceNumber: string;
};

export type Forecast = {
  supported: boolean;
  targetMonth: string | null;
  confidence: "low" | "medium" | "high";
  historyMonths: number;
  averageUnits: number | null;
  projectedUnits: number | null;
  projectedCostPkr: number | null;
  costStatus: "unknown";
  crosses200: boolean;
  thresholdUnits: number;
  message: string;
};

export type AuditCheck = {
  id: string;
  title: string;
  status: "pass" | "warning" | "unsupported" | "unknown";
  message: string;
};

export type BillAudit = {
  supported: boolean;
  month: string | null;
  printedUnits: number | null;
  printedAmountPkr: number | null;
  checks: AuditCheck[];
};

export type AlertItem = {
  id: string;
  consumerId: string | null;
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  createdAt: string;
};

export type ReminderItem = {
  id: string;
  consumerId: string | null;
  title: string;
  dueAt: string;
  kind: "bill-review" | "meter-check" | "other";
  done: boolean;
  createdAt: string;
};

export type ComplaintDraft = {
  id: string;
  consumerId: string;
  status: "draft" | "approved";
  english: string | null;
  urdu: string | null;
  clauseId: string | null;
  trackingNumber: string | null;
  createdAt: string;
  approvedAt: string | null;
};

export type AgentLog = {
  id: string;
  consumerId: string | null;
  tool: string;
  args: unknown;
  result: unknown;
  ok: boolean;
  planner: string | null;
  createdAt: string;
};

export type BackupInfo = {
  backupName: string;
  createdAt: string;
  sizeBytes: number;
};

export type DatabaseIntegrity = {
  database: "ok" | "error";
  integrity: "ok" | "error";
  foreignKeyViolations: number;
  backupCount: number;
};

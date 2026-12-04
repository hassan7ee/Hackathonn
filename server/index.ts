import cors from "cors";
import express from "express";
import type { HealthResponse } from "../shared/types.ts";
import { databaseHealth } from "./database.ts";

const app = express();
const port = Number(process.env.PORT ?? 8787);

app.use(cors());
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  const db = databaseHealth();
  const body: HealthResponse = {
    ok: db.database === "ok",
    service: "haqguard",
    phase: 1,
    database: db.database,
    tables: db.tables,
    goal: "Predict the bill before it arrives, warn on the 200-unit line, and audit it against encoded NEPRA rules.",
  };
  res.status(body.ok ? 200 : 500).json(body);
});

app.listen(port, () => {
  console.log(`HaqGuard API listening on http://127.0.0.1:${port}`);
});

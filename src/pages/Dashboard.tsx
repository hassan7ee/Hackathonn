import { useEffect, useState } from "react";
import type { HealthResponse } from "@shared/types";

export default function Dashboard() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then(async (response) => {
        if (!response.ok) throw new Error(`Health check failed (${response.status})`);
        return response.json() as Promise<HealthResponse>;
      })
      .then(setHealth)
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "API unavailable");
      });
  }, []);

  return (
    <section className="grid gap-6">
      <article className="rounded-3xl bg-pine-dark px-6 py-8 text-white">
        <p className="text-sm uppercase tracking-wider text-sand">One household goal</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-semibold leading-tight">
          See a bill shock before the bill arrives, then check it against the rules you can actually cite.
        </h2>
      </article>
      <article className="rounded-3xl border border-sand bg-white p-6">
        <h3 className="text-lg font-semibold">System</h3>
        {error && <p className="mt-3 text-clay">{error}. Start the API with npm run dev.</p>}
        {!health && !error && <p className="mt-3">Checking the local API…</p>}
        {health && (
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-clay">API</dt>
              <dd className="font-semibold">{health.ok ? "Ready" : "Not ready"}</dd>
            </div>
            <div>
              <dt className="text-sm text-clay">Database</dt>
              <dd className="font-semibold">{health.database === "ok" ? "SQLite ready" : "SQLite error"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-sm text-clay">Tables</dt>
              <dd className="font-semibold">{health.tables.join(", ")}</dd>
            </div>
          </dl>
        )}
      </article>
    </section>
  );
}

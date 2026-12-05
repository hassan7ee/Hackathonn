import { useEffect, useState } from "react";
import type { BillAudit as BillAuditResult } from "@shared/types";

export default function BillAudit() {
  const [audit, setAudit] = useState<BillAuditResult | null>(null);

  useEffect(() => {
    fetch("/api/audit")
      .then((response) => response.json() as Promise<BillAuditResult>)
      .then(setAudit);
  }, []);

  return (
    <section className="rounded-3xl border border-sand bg-white p-6">
      <h2 className="text-2xl font-semibold">Bill audit</h2>
      {!audit && <p className="mt-2 text-clay">Loading audit…</p>}
      {audit && (
        <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-3">
            <div><dt className="text-sm text-clay">Month</dt><dd className="font-semibold">{audit.month ?? "Not saved"}</dd></div>
            <div><dt className="text-sm text-clay">Printed units</dt><dd className="font-semibold">{audit.printedUnits ?? "Unknown"}</dd></div>
            <div><dt className="text-sm text-clay">Printed amount</dt><dd className="font-semibold">{audit.printedAmountPkr == null ? "Unknown" : `PKR ${audit.printedAmountPkr}`}</dd></div>
          </dl>
          <div className="mt-5 grid gap-3">
            {audit.checks.map((check) => (
              <article key={check.id} className="rounded-2xl bg-sand p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{check.title}</h3>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase">{check.status}</span>
                </div>
                <p className="mt-2 text-sm text-clay">{check.message}</p>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

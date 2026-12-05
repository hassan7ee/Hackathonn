import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Consumer, EmailProfile, Forecast as ForecastResult } from "@shared/types";
import RemindersAlerts from "../components/RemindersAlerts";

type EmailDelivery = {
  smtpConfigured: boolean;
  latest: { status: string; message: string; targetMonth?: string } | null;
};

export default function Dashboard() {
  const [consumer, setConsumer] = useState<Consumer | null>(null);
  const [profile, setProfile] = useState<EmailProfile | null>(null);
  const [forecast, setForecast] = useState<ForecastResult | null>(null);
  const [emailDelivery, setEmailDelivery] = useState<EmailDelivery | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/consumers/current"),
      fetch("/api/profile"),
      fetch("/api/forecast"),
      fetch("/api/email-delivery"),
    ])
      .then(async ([consumerResponse, profileResponse, forecastResponse, emailResponse]) => {
        if (!consumerResponse.ok || !profileResponse.ok || !forecastResponse.ok || !emailResponse.ok) {
          throw new Error("Could not load the household dashboard.");
        }
        setConsumer(await consumerResponse.json() as Consumer | null);
        setProfile(await profileResponse.json() as EmailProfile | null);
        setForecast(await forecastResponse.json() as ForecastResult);
        setEmailDelivery(await emailResponse.json() as EmailDelivery);
        setLoaded(true);
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not load the household dashboard.");
        setLoaded(true);
      });
  }, []);

  const maxUnits = Math.max(200, ...(consumer?.history.map((month) => month.units) ?? [0]));

  async function resetHousehold() {
    const confirmed = window.confirm(
      "Remove this household and all saved bills, alerts, reminders, and complaint drafts? This cannot be undone.",
    );
    if (!confirmed) return;
    setError(null);
    try {
      const response = await fetch("/api/consumers/current", { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json() as { error?: string };
        setError(body.error ?? "Could not reset the household.");
        return;
      }
      window.location.assign("/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reset the household.");
    }
  }

  return (
    <section className="grid gap-6">
      <article className="rounded-3xl bg-pine-dark px-6 py-8 text-white">
        <p className="text-sm uppercase tracking-wider text-sand">One household goal</p>
        <h2 className="mt-2 max-w-2xl text-3xl font-semibold leading-tight">
          See a bill shock before the bill arrives, then check it against the rules you can actually cite.
        </h2>
      </article>

      {error && <p className="text-clay">{error}</p>}
      {loaded && !consumer && (
        <article className="rounded-3xl border border-sand bg-white p-6">
          <h3 className="text-lg font-semibold">No bill saved yet</h3>
          <p className="mt-2 text-clay">Import one sample bill to fill the last 12 months.</p>
          <Link className="mt-4 inline-block rounded-full bg-pine px-5 py-3 font-semibold text-white" to="/import">Import bill</Link>
        </article>
      )}

      {consumer && (
        <>
          <article className="rounded-3xl border border-sand bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-2xl font-semibold">{consumer.name}</h3>
                <p className="mt-1 text-clay">{consumer.city} · {consumer.disco} · {consumer.category === "residential-non-tou" ? "Residential non-ToU" : "Unsupported category"}</p>
              </div>
              {consumer.fictional && <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold">Fictional sample</span>}
            </div>
            <button
              type="button"
              className="mt-4 rounded-full border border-clay px-4 py-2 text-sm font-semibold text-clay"
              onClick={() => void resetHousehold()}
            >
              Reset household data
            </button>
            <dl className="mt-4 grid gap-3 sm:grid-cols-4">
              <div>
                <dt className="text-sm text-clay">Reference</dt>
                <dd className="font-semibold">{consumer.referenceNumber ?? "Not on the bill"}</dd>
              </div>
              <div>
                <dt className="text-sm text-clay">Sanctioned load</dt>
                <dd className="font-semibold">{consumer.sanctionedLoadKw ?? "—"} kW</dd>
              </div>
              <div>
                <dt className="text-sm text-clay">Months on file</dt>
                <dd className="font-semibold">{consumer.history.length}</dd>
              </div>
              <div>
                <dt className="text-sm text-clay">Months at or under 200</dt>
                <dd className="font-semibold">{consumer.consecutiveMonthsAtOrBelow200 ?? 0} in a row, newest first</dd>
              </div>
            </dl>
            {consumer.billNote && <p className="mt-4 text-sm text-clay">{consumer.billNote}</p>}
          </article>
          <article className="rounded-3xl border border-sand bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Next-month usage estimate</h3>
                <p className="mt-1 text-sm text-clay">
                  {forecast?.targetMonth ? `Target month: ${forecast.targetMonth}` : "Target month unavailable"}
                  {forecast ? ` · ${forecast.confidence} confidence` : ""}
                </p>
              </div>
              <Link to="/import" className="rounded-full bg-sand px-4 py-2 text-sm font-semibold">Add bill</Link>
            </div>
            {!forecast && <p className="mt-4 text-clay">Loading estimate...</p>}
            {forecast && (
              <>
                <p className="mt-4 text-3xl font-semibold">
                  {forecast.supported && forecast.projectedUnits !== null ? `${forecast.projectedUnits} kWh` : "Unknown"}
                </p>
                <p className="mt-2 text-clay">{forecast.message}</p>
                {forecast.supported && forecast.projectedUnits !== null && (
                  <p className="mt-3 text-sm text-clay">
                    {forecast.crosses200
                      ? "This estimate may cross 200 kWh; applicable charges may change, but the exact rupee amount is unknown."
                      : "This estimate does not currently cross the 200 kWh warning threshold."}
                    {" "}Projected bill cost: unknown because no tariff rates are encoded.
                  </p>
                )}
              </>
            )}
            {profile && <p className="mt-4 text-sm text-clay">Email warnings: {profile.emailAlerts ? `enabled for ${profile.email}` : "disabled"}.</p>}
            {emailDelivery && forecast?.crosses200 && emailDelivery.latest?.targetMonth === forecast.targetMonth && (
              <p role="status" className="mt-3 text-sm text-clay">
                Email notice ({emailDelivery.latest.status}): {emailDelivery.latest.message}
              </p>
            )}
            {emailDelivery && profile?.emailAlerts && !emailDelivery.smtpConfigured && forecast?.crosses200 && (
              <p className="mt-2 text-sm text-clay">SMTP is not configured. The in-app estimate remains available; no email was sent.</p>
            )}
          </article>
          <article className="rounded-3xl border border-sand bg-white p-6">
            <h3 className="text-lg font-semibold">Monthly usage and printed bill amounts</h3>
            <div className="mt-4 grid gap-2">
              <div className="hidden grid-cols-[4.5rem_1fr_5rem_8rem] gap-3 px-1 text-xs font-semibold uppercase text-clay sm:grid">
                <span>Month</span><span>Usage</span><span className="text-right">Units</span><span className="text-right">Printed amount</span>
              </div>
              {consumer.history.map((month) => (
                <div key={month.month} className="grid grid-cols-[3.5rem_1fr_4rem_7rem] items-center gap-3 rounded-xl bg-sand p-2 text-sm sm:grid-cols-[4.5rem_1fr_5rem_8rem]">
                  <span className="font-semibold">{month.month}</span>
                  <span className="h-3 rounded-full bg-sand">
                    <span className="block h-3 rounded-full bg-pine" style={{ width: `${Math.max(4, (month.units / maxUnits) * 100)}%` }} />
                  </span>
                  <span className="text-right font-semibold">{month.units} kWh</span>
                  <span className="text-right font-semibold">{month.amount === undefined ? "Unknown" : `PKR ${month.amount.toLocaleString()}`}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-sm text-clay">Amounts are copied from the saved bill. Missing printed amounts remain unknown; no bill cost is calculated.</p>
          </article>
          <RemindersAlerts forecast={forecast} />
        </>
      )}
    </section>
  );
}

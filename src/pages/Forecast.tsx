import { useEffect, useState } from "react";
import type { AlertItem, Forecast as ForecastResult, ReminderItem } from "@shared/types";

export default function Forecast() {
  const [forecast, setForecast] = useState<ForecastResult | null>(null);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [title, setTitle] = useState("Review next electricity bill");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const [forecastResponse, remindersResponse, alertsResponse] = await Promise.all([
      fetch("/api/forecast"),
      fetch("/api/reminders"),
      fetch("/api/alerts"),
    ]);
    setForecast(await forecastResponse.json() as ForecastResult);
    setReminders(await remindersResponse.json() as ReminderItem[]);
    setAlerts(await alertsResponse.json() as AlertItem[]);
  }

  useEffect(() => { void reload(); }, []);

  async function saveReminder() {
    setError(null);
    const response = await fetch("/api/reminders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, dueAt, kind: "bill-review" }),
    });
    const body = await response.json() as { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Could not save reminder.");
      return;
    }
    setDueAt("");
    await reload();
  }

  async function toggleReminder(reminder: ReminderItem) {
    await fetch(`/api/reminders/${reminder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: !reminder.done }),
    });
    await reload();
  }

  async function deleteReminder(reminder: ReminderItem) {
    if (!window.confirm(`Delete reminder "${reminder.title}"?`)) return;
    const response = await fetch(`/api/reminders/${reminder.id}`, { method: "DELETE" });
    if (!response.ok) {
      const body = await response.json() as { error?: string };
      setError(body.error ?? "Could not delete reminder.");
      return;
    }
    setError(null);
    await reload();
  }

  async function deleteAlert(alert: AlertItem) {
    if (!window.confirm(`Delete alert "${alert.title}"?`)) return;
    const response = await fetch(`/api/alerts/${alert.id}`, { method: "DELETE" });
    if (!response.ok) {
      const body = await response.json() as { error?: string };
      setError(body.error ?? "Could not delete alert.");
      return;
    }
    setError(null);
    await reload();
  }

  async function saveThresholdAlert() {
    if (!forecast?.supported) return;
    setError(null);
    const crosses = forecast.crosses200;
    const response = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: crosses ? "Projected usage may cross 200 kWh" : "Projected usage is below 200 kWh",
        body: forecast.message,
        severity: crosses ? "warning" : "info",
      }),
    });
    const body = await response.json() as { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Could not save alert.");
      return;
    }
    await reload();
  }

  return (
    <section className="grid gap-6">
      <article className="rounded-3xl border border-sand bg-white p-6">
        <h2 className="text-2xl font-semibold">Forecast</h2>
        {!forecast && <p className="mt-2 text-clay">Loading forecast…</p>}
        {forecast && (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-sand p-4">
              <p className="text-sm text-clay">Projected usage</p>
              <p className="mt-1 text-3xl font-semibold">{forecast.projectedUnits ?? "Unknown"} kWh</p>
              <p className="mt-2 text-sm">{forecast.confidence} confidence</p>
            </div>
            <div className="rounded-2xl bg-sand p-4">
              <p className="text-sm text-clay">200 kWh threshold</p>
              <p className="mt-1 text-2xl font-semibold">{forecast.crosses200 ? "May cross" : forecast.supported ? "May stay below" : "Unsupported"}</p>
            </div>
            <div className="rounded-2xl bg-sand p-4">
              <p className="text-sm text-clay">Projected cost</p>
              <p className="mt-1 text-2xl font-semibold">Unknown</p>
              <p className="mt-2 text-sm">No tariff rupee rates are encoded.</p>
            </div>
          </div>
        )}
        {forecast && <p className="mt-4 text-clay">{forecast.message}</p>}
      </article>

      <article className="rounded-3xl border border-sand bg-white p-6">
        <h3 className="text-lg font-semibold">Saved reminders</h3>
        <div className="mt-4 flex flex-wrap gap-3">
          <input className="rounded-xl border border-sand px-3 py-3" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
          <input className="min-w-64 flex-1 rounded-xl border border-sand px-3 py-3" value={title} onChange={(event) => setTitle(event.target.value)} />
          <button type="button" className="rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void saveReminder()}>Save reminder</button>
        </div>
        {error && <p className="mt-3 text-clay">{error}</p>}
        <div className="mt-4 grid gap-2">
          {reminders.map((reminder) => (
            <article key={reminder.id} className="flex items-center justify-between gap-3 rounded-2xl bg-sand px-4 py-3">
              <button type="button" className="flex flex-1 items-center justify-between text-left" onClick={() => void toggleReminder(reminder)}>
                <span><strong>{reminder.title}</strong><span className="block text-sm text-clay">{new Date(reminder.dueAt).toLocaleString()}</span></span>
                <span className="text-sm font-semibold">{reminder.done ? "Done" : "Open"}</span>
              </button>
              <button type="button" className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-clay" onClick={() => void deleteReminder(reminder)}>Delete</button>
            </article>
          ))}
          {reminders.length === 0 && <p className="text-sm text-clay">No reminders saved.</p>}
        </div>
      </article>

      <article className="rounded-3xl border border-sand bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Saved alerts</h3>
          <button type="button" className="rounded-full bg-sand px-4 py-3 font-semibold" disabled={!forecast?.supported} onClick={() => void saveThresholdAlert()}>
            Save 200 kWh alert
          </button>
        </div>
        <div className="mt-4 grid gap-2">
          {alerts.map((alert) => (
            <article key={alert.id} className="rounded-2xl bg-sand p-4">
              <div className="flex items-start justify-between gap-3">
                <strong>{alert.title}</strong>
                <span className="text-xs font-semibold uppercase">{alert.severity}</span>
              </div>
              <p className="mt-2 text-sm text-clay">{alert.body}</p>
              <button type="button" className="mt-3 rounded-full bg-white px-3 py-2 text-sm font-semibold text-clay" onClick={() => void deleteAlert(alert)}>Delete alert</button>
            </article>
          ))}
          {alerts.length === 0 && <p className="mt-3 text-sm text-clay">No alerts saved.</p>}
        </div>
      </article>
    </section>
  );
}

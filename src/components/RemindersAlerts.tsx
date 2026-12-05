import { useEffect, useState } from "react";
import type { AlertItem, Forecast, ReminderItem } from "@shared/types";

type Props = { forecast: Forecast | null };

export default function RemindersAlerts({ forecast }: Props) {
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [title, setTitle] = useState("Review next electricity bill");
  const [dueAt, setDueAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const [remindersResponse, alertsResponse] = await Promise.all([
      fetch("/api/reminders"),
      fetch("/api/alerts"),
    ]);
    if (!remindersResponse.ok || !alertsResponse.ok) throw new Error("Could not load saved reminders and alerts.");
    setReminders(await remindersResponse.json() as ReminderItem[]);
    setAlerts(await alertsResponse.json() as AlertItem[]);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load saved reminders and alerts."));
  }, []);

  async function saveReminder() {
    setError(null);
    try {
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save reminder.");
    }
  }

  async function toggleReminder(reminder: ReminderItem) {
    try {
      const response = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: !reminder.done }),
      });
      if (!response.ok) {
        setError("Could not update the reminder.");
        return;
      }
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the reminder.");
    }
  }

  async function deleteItem(url: string, label: string) {
    if (!window.confirm(`Delete "${label}"?`)) return;
    try {
      const response = await fetch(url, { method: "DELETE" });
      const body = await response.json() as { error?: string };
      if (!response.ok) {
        setError(body.error ?? "Could not delete the item.");
        return;
      }
      await reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete the item.");
    }
  }

  async function saveThresholdAlert() {
    if (!forecast?.supported) return;
    setError(null);
    const crosses = forecast.crosses200;
    try {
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
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save alert.");
    }
  }

  return (
    <article className="grid gap-6 rounded-3xl border border-sand bg-white p-6">
      <section>
        <h3 className="text-lg font-semibold">Saved reminders</h3>
        <div className="mt-4 flex flex-wrap gap-3">
          <input aria-label="Reminder due date" className="rounded-xl border border-sand px-3 py-3" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
          <input aria-label="Reminder title" className="min-w-64 flex-1 rounded-xl border border-sand px-3 py-3" value={title} onChange={(event) => setTitle(event.target.value)} />
          <button type="button" className="rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void saveReminder()}>Save reminder</button>
        </div>
        <div className="mt-4 grid gap-2">
          {reminders.map((reminder) => (
            <article key={reminder.id} className="flex items-center justify-between gap-3 rounded-2xl bg-sand px-4 py-3">
              <button type="button" className="flex flex-1 items-center justify-between text-left" onClick={() => void toggleReminder(reminder)}>
                <span><strong>{reminder.title}</strong><span className="block text-sm text-clay">{new Date(reminder.dueAt).toLocaleString()}</span></span>
                <span className="text-sm font-semibold">{reminder.done ? "Done" : "Open"}</span>
              </button>
              <button type="button" className="rounded-full bg-white px-3 py-2 text-sm font-semibold text-clay" onClick={() => void deleteItem(`/api/reminders/${reminder.id}`, reminder.title)}>Delete</button>
            </article>
          ))}
          {reminders.length === 0 && <p className="text-sm text-clay">No reminders saved.</p>}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Saved alerts</h3>
          <button type="button" className="rounded-full bg-sand px-4 py-3 font-semibold" disabled={!forecast?.supported} onClick={() => void saveThresholdAlert()}>
            Save 200 kWh alert
          </button>
        </div>
        <div className="mt-4 grid gap-2">
          {alerts.map((alert) => (
            <article key={alert.id} className="rounded-2xl bg-sand p-4">
              <div className="flex items-start justify-between gap-3"><strong>{alert.title}</strong><span className="text-xs font-semibold uppercase">{alert.severity}</span></div>
              <p className="mt-2 text-sm text-clay">{alert.body}</p>
              <button type="button" className="mt-3 rounded-full bg-white px-3 py-2 text-sm font-semibold text-clay" onClick={() => void deleteItem(`/api/alerts/${alert.id}`, alert.title)}>Delete alert</button>
            </article>
          ))}
          {alerts.length === 0 && <p className="mt-3 text-sm text-clay">No alerts saved.</p>}
        </div>
      </section>
      {error && <p role="alert" className="text-clay">{error}</p>}
    </article>
  );
}

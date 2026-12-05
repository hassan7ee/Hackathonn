import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { EmailProfile } from "@shared/types";

type Props = {
  onRegistered: (profile: EmailProfile) => void;
};

export default function Registration({ onRegistered }: Props) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, emailAlerts }),
      });
      const body = await response.json() as EmailProfile | { error?: string };
      if (!response.ok) {
        throw new Error("error" in body ? body.error ?? "Could not save your email." : "Could not save your email.");
      }
      if (!("email" in body)) throw new Error("The server did not return the saved email profile.");
      onRegistered(body);
      navigate("/import", { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your email.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl px-4 py-12">
      <section className="rounded-3xl border border-sand bg-white p-6 sm:p-8">
        <p className="text-sm font-semibold tracking-wide text-pine">HaqGuard AI</p>
        <h1 className="mt-2 text-3xl font-semibold">Register your household email</h1>
        <p className="mt-3 text-clay">
          This email is stored only in this app's local SQLite database. It is not a login account, and no password is created.
        </p>
        <form className="mt-6 grid gap-4" onSubmit={(event) => void submit(event)}>
          <label className="grid gap-2 font-semibold" htmlFor="email">
            Email address
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded-xl border border-sand px-4 py-3 font-normal"
              placeholder="name@example.com"
            />
          </label>
          <label className="flex items-start gap-3 text-sm text-clay">
            <input
              className="mt-1"
              type="checkbox"
              checked={emailAlerts}
              onChange={(event) => setEmailAlerts(event.target.checked)}
            />
            <span>Email me when a supported next-month estimate may cross 200 kWh. This is a warning, not a guaranteed bill or charge.</span>
          </label>
          {error && <p role="alert" className="text-clay">{error}</p>}
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-pine px-5 py-3 font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : "Continue to bill import"}
          </button>
        </form>
      </section>
    </main>
  );
}

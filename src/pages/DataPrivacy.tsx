import { useEffect, useState } from "react";
import type { BackupInfo, DatabaseIntegrity, EmailProfile } from "@shared/types";

type EmailDelivery = {
  smtpConfigured: boolean;
  latest: { status: string; message: string; targetMonth?: string } | null;
};

export default function DataPrivacy() {
  const [profile, setProfile] = useState<EmailProfile | null>(null);
  const [email, setEmail] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSaved, setEmailSaved] = useState(false);
  const [delivery, setDelivery] = useState<EmailDelivery | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [integrity, setIntegrity] = useState<DatabaseIntegrity | null>(null);

  async function reload() {
    const [profileResponse, deliveryResponse, backupsResponse] = await Promise.all([
      fetch("/api/profile"),
      fetch("/api/email-delivery"),
      fetch("/api/backups"),
    ]);
    if (!profileResponse.ok || !deliveryResponse.ok || !backupsResponse.ok) {
      throw new Error("Could not load local data and privacy settings.");
    }
    const loadedProfile = await profileResponse.json() as EmailProfile | null;
    setProfile(loadedProfile);
    setEmail(loadedProfile?.email ?? "");
    setEmailAlerts(loadedProfile?.emailAlerts ?? false);
    setDelivery(await deliveryResponse.json() as EmailDelivery);
    setBackups(await backupsResponse.json() as BackupInfo[]);
  }

  useEffect(() => {
    void reload().catch((reason: unknown) => setBackupError(reason instanceof Error ? reason.message : "Could not load settings."));
  }, []);

  async function saveProfile() {
    setEmailError(null);
    setEmailSaved(false);
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, emailAlerts }),
      });
      const body = await response.json() as EmailProfile | { error?: string };
      if (!response.ok) {
        setEmailError("error" in body ? body.error ?? "Could not save email settings." : "Could not save email settings.");
        return;
      }
      if (!("email" in body)) {
        setEmailError("The server did not return the saved email profile.");
        return;
      }
      setProfile(body);
      setEmailSaved(true);
      await reload();
    } catch (reason) {
      setEmailError(reason instanceof Error ? reason.message : "Could not save email settings.");
    }
  }

  async function checkIntegrity() {
    setBackupError(null);
    try {
      const response = await fetch("/api/database/integrity");
      const body = await response.json() as DatabaseIntegrity & { error?: string };
      setIntegrity(body);
      if (!response.ok) setBackupError(body.error ?? "Database integrity check found a problem.");
    } catch (reason) {
      setBackupError(reason instanceof Error ? reason.message : "Could not check database integrity.");
    }
  }

  async function backupAction(url: string, method: "POST" | "DELETE" = "POST", confirmMessage?: string) {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setBusy(true);
    setBackupError(null);
    try {
      const response = await fetch(url, { method });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not complete the backup action.");
      await reload();
    } catch (reason) {
      setBackupError(reason instanceof Error ? reason.message : "Could not complete the backup action.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-6">
      <article className="rounded-3xl border border-sand bg-white p-6">
        <h2 className="text-2xl font-semibold">Email and alerts</h2>
        <p className="mt-2 text-clay">The contact email is stored locally in SQLite. This is not a login account.</p>
        {profile && (
          <div className="mt-4 grid max-w-xl gap-4">
            <label className="grid gap-2 font-semibold" htmlFor="profile-email">
              Email address
              <input id="profile-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="rounded-xl border border-sand px-4 py-3 font-normal" />
            </label>
            <label className="flex items-start gap-3 text-sm text-clay">
              <input className="mt-1" type="checkbox" checked={emailAlerts} onChange={(event) => setEmailAlerts(event.target.checked)} />
              <span>Send a warning email when a supported next-month estimate may cross 200 kWh.</span>
            </label>
            <button type="button" className="w-fit rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void saveProfile()}>Save email settings</button>
            {emailError && <p role="alert" className="text-clay">{emailError}</p>}
            {emailSaved && <p role="status" className="text-pine">Email settings saved.</p>}
          </div>
        )}
        {delivery && (
          <p className="mt-4 text-sm text-clay">
            SMTP: {delivery.smtpConfigured ? "configured" : "not configured"}.
            {delivery.latest && <> Latest notification ({delivery.latest.status}{delivery.latest.targetMonth ? `, ${delivery.latest.targetMonth}` : ""}): {delivery.latest.message}</>}
          </p>
        )}
      </article>

      <article className="rounded-3xl border border-sand bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Local database integrity</h2>
            <p className="mt-2 text-clay">Run SQLite integrity and foreign-key checks on this device.</p>
          </div>
          <button type="button" className="rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void checkIntegrity()}>Check database</button>
        </div>
        {integrity && (
          <dl className="mt-4 grid gap-3 sm:grid-cols-4">
            <div><dt className="text-sm text-clay">Database</dt><dd className="font-semibold">{integrity.database}</dd></div>
            <div><dt className="text-sm text-clay">Integrity</dt><dd className="font-semibold">{integrity.integrity}</dd></div>
            <div><dt className="text-sm text-clay">Foreign-key violations</dt><dd className="font-semibold">{integrity.foreignKeyViolations}</dd></div>
            <div><dt className="text-sm text-clay">Local backups</dt><dd className="font-semibold">{integrity.backupCount}</dd></div>
          </dl>
        )}
      </article>

      <article className="rounded-3xl border border-sand bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Local SQLite backups</h2>
            <p className="mt-2 text-clay">Backups remain on this device unless you download them.</p>
          </div>
          <button type="button" disabled={busy} className="rounded-full bg-pine px-5 py-3 font-semibold text-white disabled:opacity-60" onClick={() => void backupAction("/api/backup")}>
            {busy ? "Working..." : "Create backup"}
          </button>
        </div>
        {backupError && <p role="alert" className="mt-3 text-clay">{backupError}</p>}
        <div className="mt-4 grid gap-2">
          {backups.map((backup) => (
            <article key={backup.backupName} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand px-4 py-3">
              <div>
                <p className="font-semibold">{backup.backupName}</p>
                <p className="text-sm text-clay">{new Date(backup.createdAt).toLocaleString()} · {Math.max(1, Math.round(backup.sizeBytes / 1024))} KB</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a className="rounded-full bg-white px-4 py-2 text-sm font-semibold" href={`/api/backups/${encodeURIComponent(backup.backupName)}`} download={backup.backupName}>Download</a>
                <button type="button" disabled={busy} className="rounded-full bg-white px-4 py-2 text-sm font-semibold disabled:opacity-60" onClick={() => void backupAction(`/api/backups/${encodeURIComponent(backup.backupName)}/restore`, "POST", `Restore "${backup.backupName}"? This replaces the current local household data.`)}>Restore</button>
                <button type="button" disabled={busy} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-clay disabled:opacity-60" onClick={() => void backupAction(`/api/backups/${encodeURIComponent(backup.backupName)}`, "DELETE", `Delete "${backup.backupName}" from local storage?`)}>Delete</button>
              </div>
            </article>
          ))}
          {backups.length === 0 && <p className="text-sm text-clay">No backups saved yet.</p>}
        </div>
      </article>
    </section>
  );
}

import { useEffect, useState } from "react";
import type { AgentLog, BackupInfo, DatabaseIntegrity } from "@shared/types";

export default function AgentActivity() {
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [integrity, setIntegrity] = useState<DatabaseIntegrity | null>(null);
  const [integrityError, setIntegrityError] = useState<string | null>(null);

  async function reloadBackups() {
    const response = await fetch("/api/backups");
    if (!response.ok) throw new Error("Could not load backups.");
    setBackups(await response.json() as BackupInfo[]);
  }

  async function checkIntegrity() {
    setIntegrityError(null);
    try {
      const response = await fetch("/api/database/integrity");
      const body = await response.json() as DatabaseIntegrity & { error?: string };
      setIntegrity(body);
      if (!response.ok) setIntegrityError(body.error ?? "Database integrity check found a problem.");
      await reloadLogs();
    } catch (reason) {
      setIntegrityError(reason instanceof Error ? reason.message : "Could not check database integrity.");
    }
  }

  async function reloadLogs() {
    const response = await fetch("/api/agent-logs");
    if (response.ok) setLogs(await response.json() as AgentLog[]);
  }

  useEffect(() => {
    void reloadLogs();
    void reloadBackups().catch((reason: unknown) => {
      setBackupError(reason instanceof Error ? reason.message : "Could not load backups.");
    });
  }, []);

  async function createBackup() {
    setCreatingBackup(true);
    setBackupError(null);
    try {
      const response = await fetch("/api/backup", { method: "POST" });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not create backup.");
      await reloadBackups();
      fetch("/api/agent-logs")
        .then((logResponse) => logResponse.json() as Promise<AgentLog[]>)
        .then(setLogs);
    } catch (reason) {
      setBackupError(reason instanceof Error ? reason.message : "Could not create backup.");
    } finally {
      setCreatingBackup(false);
    }
  }

  async function restoreBackup(backupName: string) {
    const confirmed = window.confirm(
      `Restore "${backupName}"? This replaces the current local household and activity data with the backup.`,
    );
    if (!confirmed) return;

    setCreatingBackup(true);
    setBackupError(null);
    try {
      const response = await fetch(`/api/backups/${encodeURIComponent(backupName)}/restore`, { method: "POST" });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not restore backup.");
      await reloadBackups();
      fetch("/api/agent-logs")
        .then((logResponse) => logResponse.json() as Promise<AgentLog[]>)
        .then(setLogs);
    } catch (reason) {
      setBackupError(reason instanceof Error ? reason.message : "Could not restore backup.");
    } finally {
      setCreatingBackup(false);
    }
  }

  async function deleteBackup(backupName: string) {
    const confirmed = window.confirm(`Delete "${backupName}" from local storage? This cannot be undone.`);
    if (!confirmed) return;

    setCreatingBackup(true);
    setBackupError(null);
    try {
      const response = await fetch(`/api/backups/${encodeURIComponent(backupName)}`, { method: "DELETE" });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Could not delete backup.");
      await reloadBackups();
      fetch("/api/agent-logs")
        .then((logResponse) => logResponse.json() as Promise<AgentLog[]>)
        .then(setLogs);
    } catch (reason) {
      setBackupError(reason instanceof Error ? reason.message : "Could not delete backup.");
    } finally {
      setCreatingBackup(false);
    }
  }

  return (
    <section className="grid gap-6">
      <article className="rounded-3xl border border-sand bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Database integrity</h2>
            <p className="mt-2 text-clay">Run local SQLite integrity and foreign-key checks.</p>
          </div>
          <button type="button" className="rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void checkIntegrity()}>
            Check database
          </button>
        </div>
        {integrity && (
          <dl className="mt-4 grid gap-3 sm:grid-cols-4">
            <div><dt className="text-sm text-clay">Database</dt><dd className="font-semibold">{integrity.database}</dd></div>
            <div><dt className="text-sm text-clay">Integrity</dt><dd className="font-semibold">{integrity.integrity}</dd></div>
            <div><dt className="text-sm text-clay">Foreign-key violations</dt><dd className="font-semibold">{integrity.foreignKeyViolations}</dd></div>
            <div><dt className="text-sm text-clay">Local backups</dt><dd className="font-semibold">{integrity.backupCount}</dd></div>
          </dl>
        )}
        {integrityError && <p className="mt-3 text-clay">{integrityError}</p>}
      </article>

      <article className="rounded-3xl border border-sand bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Local backups</h2>
            <p className="mt-2 text-clay">Create and download timestamped copies of the local SQLite database.</p>
          </div>
          <button type="button" className="rounded-full bg-pine px-5 py-3 font-semibold text-white disabled:opacity-60" disabled={creatingBackup} onClick={() => void createBackup()}>
            {creatingBackup ? "Creating..." : "Create backup"}
          </button>
        </div>
        {backupError && <p className="mt-3 text-clay">{backupError}</p>}
        <div className="mt-4 grid gap-2">
          {backups.map((backup) => (
            <article key={backup.backupName} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sand px-4 py-3">
              <div>
                <p className="font-semibold">{backup.backupName}</p>
                <p className="text-sm text-clay">{new Date(backup.createdAt).toLocaleString()} · {Math.max(1, Math.round(backup.sizeBytes / 1024))} KB</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a className="rounded-full bg-white px-4 py-2 text-sm font-semibold" href={`/api/backups/${encodeURIComponent(backup.backupName)}`} download={backup.backupName}>Download</a>
                <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-semibold disabled:opacity-60" disabled={creatingBackup} onClick={() => void restoreBackup(backup.backupName)}>Restore</button>
                <button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-clay disabled:opacity-60" disabled={creatingBackup} onClick={() => void deleteBackup(backup.backupName)}>Delete</button>
              </div>
            </article>
          ))}
          {backups.length === 0 && <p className="text-sm text-clay">No backups saved yet.</p>}
        </div>
      </article>

      <article className="rounded-3xl border border-sand bg-white p-6">
        <h2 className="text-2xl font-semibold">Agent activity</h2>
        <p className="mt-2 text-clay">Executable tool results are recorded in local SQLite. No external model call is made here.</p>
        <div className="mt-5 grid gap-3">
          {logs.map((log) => (
            <article key={log.id} className="rounded-2xl bg-sand p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold">{log.tool}</h3>
                <span className="text-sm font-semibold">{log.ok ? "Success" : "Failed"}</span>
              </div>
              <p className="mt-2 text-xs text-clay">{new Date(log.createdAt).toLocaleString()}</p>
              {log.planner && <p className="mt-2 text-sm">Planner: {log.planner}</p>}
              <pre className="mt-3 overflow-x-auto rounded-xl bg-white p-3 text-xs">{JSON.stringify({ args: log.args, result: log.result }, null, 2)}</pre>
            </article>
          ))}
          {logs.length === 0 && <p className="mt-3 text-clay">No tool calls recorded yet.</p>}
        </div>
      </article>
    </section>
  );
}

import { useEffect, useState } from "react";
import type { AgentLog } from "@shared/types";

export default function AgentActivity() {
  const [logs, setLogs] = useState<AgentLog[]>([]);

  useEffect(() => {
    fetch("/api/agent-logs")
      .then((response) => response.json() as Promise<AgentLog[]>)
      .then(setLogs);
  }, []);

  return (
    <section className="rounded-3xl border border-sand bg-white p-6">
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
    </section>
  );
}

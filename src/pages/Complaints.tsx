import { useEffect, useState } from "react";
import type { ComplaintDraft } from "@shared/types";

export default function Complaints() {
  const [drafts, setDrafts] = useState<ComplaintDraft[]>([]);
  const [english, setEnglish] = useState("");
  const [urdu, setUrdu] = useState("");
  const [tracking, setTracking] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const response = await fetch("/api/complaints");
    setDrafts(await response.json() as ComplaintDraft[]);
  }

  useEffect(() => { void reload(); }, []);

  async function saveDraft() {
    setError(null);
    const response = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ english, urdu, clauseId: "threshold-200" }),
    });
    const body = await response.json() as { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Could not save complaint draft.");
      return;
    }
    setEnglish("");
    setUrdu("");
    await reload();
  }

  async function action(path: string) {
    const response = await fetch(path, { method: "POST" });
    if (!response.ok) {
      const body = await response.json() as { error?: string };
      setError(body.error ?? "Could not update complaint.");
      return;
    }
    setError(null);
    await reload();
  }

  async function saveTracking(id: string) {
    const response = await fetch(`/api/complaints/${id}/tracking`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackingNumber: tracking[id] ?? "" }),
    });
    if (!response.ok) {
      const body = await response.json() as { error?: string };
      setError(body.error ?? "Could not save tracking number.");
      return;
    }
    await reload();
  }

  return (
    <section className="grid gap-6">
      <article className="rounded-3xl border border-sand bg-white p-6">
        <h2 className="text-2xl font-semibold">Complaints</h2>
        <p className="mt-2 text-clay">This creates a draft only. HaqGuard does not file or send anything.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-2 font-semibold">English draft<textarea className="rounded-xl border border-sand px-3 py-3 font-normal" rows={6} value={english} onChange={(event) => setEnglish(event.target.value)} /></label>
          <label className="grid gap-2 font-semibold">Urdu draft<textarea className="rounded-xl border border-sand px-3 py-3 font-normal" rows={6} value={urdu} onChange={(event) => setUrdu(event.target.value)} /></label>
        </div>
        <button type="button" className="mt-4 rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void saveDraft()}>Save draft</button>
        {error && <p className="mt-3 text-clay">{error}</p>}
      </article>

      {drafts.map((draft) => (
        <article key={draft.id} className="rounded-3xl border border-sand bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">Draft {draft.id.slice(0, 8)}</h3>
            <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold">{draft.status}</span>
          </div>
          {draft.english && <p className="mt-3 whitespace-pre-wrap">{draft.english}</p>}
          {draft.urdu && <p className="mt-3 whitespace-pre-wrap">{draft.urdu}</p>}
          {draft.status === "draft" && <button type="button" className="mt-4 rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void action(`/api/complaints/${draft.id}/approve`)}>Approve draft</button>}
          {draft.status === "approved" && (
            <div className="mt-4 flex flex-wrap gap-3">
              <input className="rounded-xl border border-sand px-3 py-3" placeholder="Official tracking number" value={tracking[draft.id] ?? draft.trackingNumber ?? ""} onChange={(event) => setTracking((current) => ({ ...current, [draft.id]: event.target.value }))} />
              <button type="button" className="rounded-full bg-sand px-5 py-3 font-semibold" onClick={() => void saveTracking(draft.id)}>Record tracking number</button>
            </div>
          )}
          {draft.trackingNumber && <p className="mt-3 text-sm font-semibold">Recorded official tracking: {draft.trackingNumber}</p>}
        </article>
      ))}
    </section>
  );
}

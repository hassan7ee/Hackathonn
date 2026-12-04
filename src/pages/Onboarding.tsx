import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ConsumerDraft, ReferenceLookup } from "@shared/types";
import BillEditor from "../components/BillEditor";

type Method = "sample" | "upload" | "reference" | "manual";

const blank = (): ConsumerDraft => ({
  name: "",
  disco: "PESCO",
  category: "residential-non-tou",
  meterType: "traditional",
  city: "Peshawar",
  protectedEligible: null,
  history: [{ month: "", multiplyingFactor: 1, units: 0 }],
  warnings: ["Enter the readings from the bill. Units update when both meter readings are filled in."],
});

export default function Onboarding() {
  const navigate = useNavigate();
  const [method, setMethod] = useState<Method>("sample");
  const [draft, setDraft] = useState<ConsumerDraft | null>(null);
  const [paste, setPaste] = useState("");
  const [reference, setReference] = useState("");
  const [lookup, setLookup] = useState<ReferenceLookup | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadSample(sampleId: string) {
    setError(null);
    const response = await fetch("/api/bills/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sampleId }),
    });
    setDraft((await response.json()) as ConsumerDraft);
  }

  async function parseText(text: string) {
    setError(null);
    const response = await fetch("/api/bills/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    setDraft((await response.json()) as ConsumerDraft);
  }

  async function onFile(file: File) {
    setError(null);
    if (file.type.startsWith("image/")) {
      setDraft({
        ...blank(),
        warnings: ["This image could not be read. Paste the bill text, or load a sample, then correct the fields."],
        history: [],
      });
      return;
    }
    if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = "";
      bytes.forEach((value) => {
        binary += String.fromCharCode(value);
      });
      const response = await fetch("/api/bills/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pdfBase64: btoa(binary) }),
      });
      setDraft((await response.json()) as ConsumerDraft);
      return;
    }
    await parseText(await file.text());
  }

  async function checkReference() {
    setError(null);
    const response = await fetch("/api/reference", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referenceNumber: reference }),
    });
    const body = (await response.json()) as ReferenceLookup & { error?: string };
    if (!response.ok) {
      setError(body.error ?? "Enter a reference number.");
      return;
    }
    setLookup(body);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    setError(null);
    const response = await fetch("/api/consumers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draft),
    });
    const body = (await response.json()) as { error?: string };
    setSaving(false);
    if (!response.ok) {
      setError(body.error ?? "Could not save.");
      return;
    }
    navigate("/");
  }

  const methods: Array<[Method, string]> = [
    ["sample", "Sample bill"],
    ["upload", "Upload or paste"],
    ["reference", "Reference number"],
    ["manual", "Manual entry"],
  ];

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold">Import a bill</h2>
        <p className="mt-2 max-w-2xl text-clay">Three ways in. Correct every field before it is saved. One sample fills the last 12 months without typing them.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {methods.map(([id, label]) => (
            <button key={id} type="button" className={`rounded-full px-4 py-3 font-semibold ${method === id ? "bg-pine text-white" : "bg-sand"}`} onClick={() => setMethod(id)}>
              {label}
            </button>
          ))}
        </div>
      </section>

      {method === "sample" && (
        <section className="flex flex-wrap gap-3">
          <button type="button" className="rounded-2xl bg-pine px-5 py-4 text-left font-semibold text-white" onClick={() => loadSample("peshawar-normal")}>
            Load 12-month household
            <span className="mt-1 block text-sm font-normal text-sand">Amina Khan, latest month 105 kWh</span>
          </button>
          <button type="button" className="rounded-2xl bg-white px-5 py-4 text-left font-semibold ring-1 ring-sand" onClick={() => loadSample("peshawar-prorata")}>
            Load pro-rata example
            <span className="mt-1 block text-sm font-normal text-clay">208 units over 33 days</span>
          </button>
        </section>
      )}

      {method === "upload" && (
        <section className="grid gap-3 rounded-3xl border border-sand bg-white p-6">
          <label className="font-semibold">
            Bill file
            <input className="mt-2 block w-full" type="file" accept=".txt,.json,application/pdf,image/*" onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void onFile(file);
            }} />
          </label>
          <label className="grid gap-2 font-semibold">
            Or paste bill text
            <textarea className="rounded-xl border border-sand px-3 py-3 font-normal" rows={6} value={paste} onChange={(event) => setPaste(event.target.value)} placeholder={"NAME: Amina Khan\nCATEGORY: residential-non-tou\n2026-11 | 2026-11-30 | 49708 | 49813 | 1 | 105 | 30 | 2550 | 0"} />
          </label>
          <button type="button" className="w-fit rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => parseText(paste)}>Extract fields</button>
        </section>
      )}

      {method === "reference" && (
        <section className="grid gap-3 rounded-3xl border border-sand bg-white p-6">
          <label className="grid gap-2 font-semibold">
            14-digit reference number
            <input className="rounded-xl border border-sand px-3 py-3 font-normal" value={reference} onChange={(event) => setReference(event.target.value)} />
          </label>
          <button type="button" className="w-fit rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void checkReference()}>Check official retrieval</button>
          {lookup && (
            <div className="rounded-2xl bg-sand p-4">
              <p>{lookup.message}</p>
              <a className="mt-2 inline-block font-semibold text-pine" href={lookup.portalUrl} target="_blank" rel="noreferrer">Open the official PITC bill portal</a>
              <label className="mt-4 grid gap-2 font-semibold">
                Paste the bill after you download it
                <textarea className="rounded-xl border border-sand bg-white px-3 py-3 font-normal" rows={5} value={paste} onChange={(event) => setPaste(event.target.value)} />
              </label>
              <button type="button" className="mt-3 rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => parseText(paste)}>Extract fields</button>
            </div>
          )}
        </section>
      )}

      {method === "manual" && !draft && (
        <button type="button" className="w-fit rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => setDraft(blank())}>Start a blank bill</button>
      )}

      {draft && <BillEditor draft={draft} onChange={setDraft} onSave={() => void save()} saving={saving} error={error} />}
      {!draft && error && <p className="text-clay">{error}</p>}
    </div>
  );
}

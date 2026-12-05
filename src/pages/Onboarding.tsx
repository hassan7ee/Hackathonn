import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ConsumerDraft, ReferenceLookup } from "@shared/types";
import BillEditor from "../components/BillEditor";

type Method = "sample" | "upload" | "reference";

export default function Onboarding() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [method, setMethod] = useState<Method>("sample");
  const [draft, setDraft] = useState<ConsumerDraft | null>(null);
  const [paste, setPaste] = useState("");
  const [reference, setReference] = useState("");
  const [lookup, setLookup] = useState<ReferenceLookup | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function loadSample(sampleId: string) {
    setError(null);
    try {
      const response = await fetch("/api/bills/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sampleId }),
      });
      if (!response.ok) throw new Error("Could not load the sample bill.");
      setDraft((await response.json()) as ConsumerDraft);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load the sample bill.");
    }
  }

  async function parseText(text: string) {
    setError(null);
    try {
      const response = await fetch("/api/bills/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) throw new Error("Could not read the bill text.");
      setDraft((await response.json()) as ConsumerDraft);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read the bill text.");
    }
  }

  async function onFile(file: File) {
    setError(null);
    setSelectedFile(file.name);
    setUploading(true);
    try {
      if (file.type.startsWith("image/")) {
        setUploadProgress("Starting private, on-device OCR…");
        const { createWorker } = await import("tesseract.js");
        const worker = await createWorker("eng", 1, {
          workerPath: "/ocr/worker/worker.min.js",
          corePath: "/ocr/core",
          langPath: "/ocr/lang/4.0.0_best_int",
          gzip: true,
          logger: ({ status, progress }) => {
            setUploadProgress(`${status} ${Math.round(progress * 100)}%`);
          },
        });
        try {
          const bitmap = await createImageBitmap(file);
          const canvas = document.createElement("canvas");
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
          try {
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Your browser could not prepare this image for OCR.");
            context.drawImage(bitmap, 0, 0);
          } finally {
            bitmap.close();
          }
          const result = await worker.recognize(canvas);
          if (!result.data.text.trim()) {
            throw new Error("No readable text was found in the image. Try a clearer, well-lit photo.");
          }
          setPaste(result.data.text);
          await parseText(result.data.text);
        } finally {
          await worker.terminate();
        }
        return;
      }
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let binary = "";
        bytes.forEach((value) => { binary += String.fromCharCode(value); });
        const response = await fetch("/api/bills/parse", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pdfBase64: btoa(binary) }),
        });
        if (!response.ok) throw new Error("Could not read this PDF bill.");
        setDraft((await response.json()) as ConsumerDraft);
        return;
      }
      if (!file.type.startsWith("text/") && !file.name.toLowerCase().endsWith(".txt")) {
        throw new Error("Choose a PDF or text bill file.");
      }
      await parseText(await file.text());
    } catch (reason) {
      const fallback = file.type.startsWith("image/")
        ? "Could not read this image. Try a clear JPG or PNG photo."
        : "Could not read the selected bill file.";
      setError(reason instanceof Error ? reason.message : fallback);
    } finally {
      setUploading(false);
      setUploadProgress("");
    }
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
    ["upload", "Upload bill"],
    ["reference", "Reference number"],
  ];

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold">Import a bill</h2>
        <p className="mt-2 max-w-2xl text-clay">Load a sample, upload or paste a bill, or use the official portal handoff. Review extracted fields before saving.</p>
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
        <section className="grid gap-4 rounded-3xl border border-sand bg-white p-6">
          <div
            className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${dragging ? "border-pine bg-sand" : "border-sand"}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              const file = event.dataTransfer.files[0];
              if (file) void onFile(file);
            }}
          >
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept="image/*,.pdf,.txt,application/pdf,text/plain"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onFile(file);
                event.currentTarget.value = "";
              }}
            />
            <p className="font-semibold">Drag and drop your bill here</p>
            <p className="mt-1 text-sm text-clay">Upload a photo, PDF or TXT. Images are OCR’d in your browser and stay on this device.</p>
            <button
              type="button"
              className="mt-4 rounded-full bg-pine px-5 py-3 font-semibold text-white disabled:opacity-60"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
            >
              {uploading ? "Reading bill…" : "Browse files"}
            </button>
            {selectedFile && <p className="mt-3 text-sm text-clay">{selectedFile}</p>}
            {uploadProgress && <p role="status" aria-live="polite" className="mt-2 text-sm text-clay">{uploadProgress}</p>}
          </div>
          <label className="grid gap-2 font-semibold">
            Or paste bill text
            <textarea className="rounded-xl border border-sand px-3 py-3 font-normal" rows={6} value={paste} onChange={(event) => setPaste(event.target.value)} placeholder={"NAME: Amina Khan\nCATEGORY: residential-non-tou\n2026-11 | 2026-11-30 | 49708 | 49813 | 1 | 105 | 30 | 2550 | 0"} />
          </label>
          <button type="button" className="w-fit rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => parseText(paste)}>Extract fields</button>
          {error && <p role="alert" className="text-clay">{error}</p>}
        </section>
      )}

      {method === "reference" && (
        <section className="grid gap-3 rounded-3xl border border-sand bg-white p-6">
          <p className="text-sm text-clay">HaqGuard cannot retrieve a bill using a reference number. Use the official portal to download your bill, then upload it or paste its text here.</p>
          <label className="grid gap-2 font-semibold">
            14-digit reference number
            <input className="rounded-xl border border-sand px-3 py-3 font-normal" value={reference} onChange={(event) => setReference(event.target.value)} />
          </label>
          <button type="button" className="w-fit rounded-full bg-pine px-5 py-3 font-semibold text-white" onClick={() => void checkReference()}>Show official bill portal</button>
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

      {draft && <BillEditor draft={draft} onChange={setDraft} onSave={() => void save()} saving={saving} error={error} />}
      {!draft && error && method !== "upload" && <p role="alert" className="text-clay">{error}</p>}
    </div>
  );
}

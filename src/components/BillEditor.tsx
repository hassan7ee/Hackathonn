import type { BillingMonth, ConsumerCategory, ConsumerDraft } from "@shared/types";

type Props = {
  draft: ConsumerDraft;
  onChange: (draft: ConsumerDraft) => void;
  onSave: () => void;
  saving: boolean;
  error?: string | null;
};

export default function BillEditor({ draft, onChange, onSave, saving, error }: Props) {
  function patch(partial: Partial<ConsumerDraft>) {
    onChange({ ...draft, ...partial });
  }

  function patchMonth(index: number, partial: Partial<BillingMonth>) {
    const history = draft.history.map((month, monthIndex) => {
      if (monthIndex !== index) return month;
      const next = { ...month, ...partial };
      if (
        next.previousReading !== undefined &&
        next.currentReading !== undefined &&
        next.currentReading >= next.previousReading
      ) {
        next.units = (next.currentReading - next.previousReading) * (next.multiplyingFactor || 1);
      }
      return next;
    });
    onChange({ ...draft, history });
  }

  function addMonth() {
    onChange({
      ...draft,
      history: [...draft.history, { month: "", multiplyingFactor: 1, units: 0 }],
    });
  }

  return (
    <section className="rounded-3xl border border-sand bg-white p-6">
      <h3 className="text-lg font-semibold">Check the fields, then save</h3>
      <p className="mt-1 text-sm text-clay">Printed amounts stay as entered. HaqGuard does not invent missing charges.</p>
      {draft.warnings.length > 0 && (
        <ul className="mt-4 grid gap-2">
          {draft.warnings.map((warning) => (
            <li key={warning} className="rounded-2xl bg-sand px-4 py-3 text-sm">{warning}</li>
          ))}
        </ul>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">
          Name
          <input className="rounded-xl border border-sand px-3 py-3 font-normal" value={draft.name} onChange={(event) => patch({ name: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Reference number
          <input className="rounded-xl border border-sand px-3 py-3 font-normal" value={draft.referenceNumber ?? ""} onChange={(event) => patch({ referenceNumber: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          City
          <input className="rounded-xl border border-sand px-3 py-3 font-normal" value={draft.city} onChange={(event) => patch({ city: event.target.value })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Sanctioned load (kW)
          <input className="rounded-xl border border-sand px-3 py-3 font-normal" inputMode="decimal" value={draft.sanctionedLoadKw ?? ""} onChange={(event) => patch({ sanctionedLoadKw: event.target.value === "" ? undefined : Number(event.target.value) })} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Category
          <select className="rounded-xl border border-sand px-3 py-3 font-normal" value={draft.category} onChange={(event) => patch({ category: event.target.value as ConsumerCategory })}>
            <option value="residential-non-tou">Residential non-ToU</option>
            <option value="unsupported">Unsupported</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          Protected status on the bill
          <select
            className="rounded-xl border border-sand px-3 py-3 font-normal"
            value={draft.protectedEligible === null ? "unknown" : draft.protectedEligible ? "yes" : "no"}
            onChange={(event) => patch({ protectedEligible: event.target.value === "unknown" ? null : event.target.value === "yes" })}
          >
            <option value="unknown">Unknown</option>
            <option value="yes">Protected</option>
            <option value="no">Unprotected</option>
          </select>
        </label>
      </div>
      <label className="mt-4 grid gap-1 text-sm font-semibold">
        Bill note
        <textarea className="rounded-xl border border-sand px-3 py-3 font-normal" rows={2} value={draft.billNote ?? ""} onChange={(event) => patch({ billNote: event.target.value })} />
      </label>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="text-clay">
            <tr>
              <th className="py-2 pr-2">Month</th>
              <th className="py-2 pr-2">Date</th>
              <th className="py-2 pr-2">Previous</th>
              <th className="py-2 pr-2">Current</th>
              <th className="py-2 pr-2">MF</th>
              <th className="py-2 pr-2">Units</th>
              <th className="py-2 pr-2">Days</th>
              <th className="py-2">Amount</th>
            </tr>
          </thead>
          <tbody>
            {draft.history.map((month, index) => (
              <tr key={`${month.month}-${index}`} className="border-t border-sand">
                <td className="py-2 pr-2"><input className="w-24 rounded-lg border border-sand px-2 py-2" value={month.month} onChange={(event) => patchMonth(index, { month: event.target.value })} /></td>
                <td className="py-2 pr-2"><input className="w-32 rounded-lg border border-sand px-2 py-2" value={month.readingDate ?? ""} onChange={(event) => patchMonth(index, { readingDate: event.target.value })} /></td>
                <td className="py-2 pr-2"><input className="w-24 rounded-lg border border-sand px-2 py-2" inputMode="decimal" value={month.previousReading ?? ""} onChange={(event) => patchMonth(index, { previousReading: event.target.value === "" ? undefined : Number(event.target.value) })} /></td>
                <td className="py-2 pr-2"><input className="w-24 rounded-lg border border-sand px-2 py-2" inputMode="decimal" value={month.currentReading ?? ""} onChange={(event) => patchMonth(index, { currentReading: event.target.value === "" ? undefined : Number(event.target.value) })} /></td>
                <td className="py-2 pr-2"><input className="w-16 rounded-lg border border-sand px-2 py-2" inputMode="decimal" value={month.multiplyingFactor} onChange={(event) => patchMonth(index, { multiplyingFactor: Number(event.target.value) })} /></td>
                <td className="py-2 pr-2 font-semibold">{month.units}</td>
                <td className="py-2 pr-2"><input className="w-16 rounded-lg border border-sand px-2 py-2" inputMode="numeric" value={month.days ?? ""} onChange={(event) => patchMonth(index, { days: event.target.value === "" ? undefined : Number(event.target.value) })} /></td>
                <td className="py-2"><input className="w-24 rounded-lg border border-sand px-2 py-2" inputMode="decimal" value={month.amount ?? ""} onChange={(event) => patchMonth(index, { amount: event.target.value === "" ? undefined : Number(event.target.value) })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className="rounded-full bg-sand px-4 py-3 font-semibold" onClick={addMonth}>Add month</button>
        <button type="button" className="rounded-full bg-pine px-5 py-3 font-semibold text-white disabled:opacity-60" onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : "Save household"}
        </button>
      </div>
      {error && <p className="mt-3 text-clay">{error}</p>}
    </section>
  );
}

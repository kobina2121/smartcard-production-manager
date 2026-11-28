// apps/desktop/src/renderer/pages/ProductionEntryPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { machineCategoryLabel } from "@scpm/shared";

export function ProductionEntryPage() {
  const [machines, setMachines] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [cats, setCats] = useState<any[]>([]);
  const [current, setCurrent] = useState<any>(null);
  const [form, setForm] = useState({
    machineId: "",
    shiftId: "",
    productionDate: new Date().toISOString().slice(0, 10),
    goodQty: 0,
    badQty: 0,
    notes: "",
    defects: [] as { defectCategoryId: string; quantity: number }[],
  });
  const [msg, setMsg] = useState("");
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => {
    api("/api/machines?pageSize=100").then((r: any) => setMachines(r.items));
    api("/api/shifts").then(setShifts);
    api("/api/defect-categories").then(setCats);
    api("/api/shifts/current").then((r: any) => {
      setCurrent(r);
      if (r.shift) setForm((f) => ({ ...f, shiftId: r.shift.id, productionDate: r.productionDate }));
    });
    loadRecent();
  }, []);

  const loadRecent = () => {
    api("/api/production?pageSize=20").then((r: any) => setRecent(r.items));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    try {
      const payload = {
        machineId: form.machineId,
        shiftId: form.shiftId,
        productionDate: form.productionDate,
        goodQty: Number(form.goodQty),
        badQty: Number(form.badQty),
        notes: form.notes,
        defects: form.defects.filter((d) => d.quantity > 0),
      };
      await api("/api/production", { method: "POST", body: JSON.stringify(payload) });
      setMsg("Entry saved.");
      setForm((f) => ({ ...f, goodQty: 0, badQty: 0, notes: "", defects: [] }));
      loadRecent();
    } catch (e: any) {
      setMsg("Error: " + e.message);
    }
  };

  const addDefect = () => {
    setForm((f) => ({ ...f, defects: [...f.defects, { defectCategoryId: cats[0]?.id, quantity: 0 }] }));
  };
  const updateDefect = (i: number, patch: any) => {
    setForm((f) => {
      const defects = [...f.defects];
      defects[i] = { ...defects[i], ...patch };
      return { ...f, defects };
    });
  };
  const removeDefect = (i: number) => {
    setForm((f) => ({ ...f, defects: f.defects.filter((_, idx) => idx !== i) }));
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Production Entry</h1>
      {current && (
        <div className="text-sm text-slate-500">
          Suggested shift: <strong>{current.shift?.name}</strong> · Production date: <strong>{current.productionDate}</strong>
        </div>
      )}
      <form onSubmit={submit} className="bg-white p-5 rounded border border-slate-200 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <select className="border rounded px-3 py-2" value={form.machineId} onChange={(e) => setForm({ ...form, machineId: e.target.value })} required>
            <option value="">Select machine</option>
            {machines.map((m) => <option key={m.id} value={m.id}>{machineCategoryLabel(m.machineCategory)} · {m.subcategory || "Unspecified"} · {m.code} — {m.name}</option>)}
          </select>
          <select className="border rounded px-3 py-2" value={form.shiftId} onChange={(e) => setForm({ ...form, shiftId: e.target.value })} required>
            <option value="">Select shift</option>
            {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input type="date" className="border rounded px-3 py-2" value={form.productionDate} onChange={(e) => setForm({ ...form, productionDate: e.target.value })} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-600">Good Cards</label>
            <input type="number" min={0} className="w-full border rounded px-3 py-2 mt-1" value={form.goodQty} onChange={(e) => setForm({ ...form, goodQty: Number(e.target.value) })} />
          </div>
          <div>
            <label className="text-xs text-slate-600">Bad Cards</label>
            <input type="number" min={0} className="w-full border rounded px-3 py-2 mt-1" value={form.badQty} onChange={(e) => setForm({ ...form, badQty: Number(e.target.value) })} />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-slate-600">Defect Classification (optional)</label>
            <button type="button" onClick={addDefect} className="text-xs text-blue-600">+ Add</button>
          </div>
          {form.defects.map((d, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <select className="border rounded px-3 py-2 flex-1" value={d.defectCategoryId} onChange={(e) => updateDefect(i, { defectCategoryId: e.target.value })}>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input type="number" min={0} className="border rounded px-3 py-2 w-24" value={d.quantity} onChange={(e) => updateDefect(i, { quantity: Number(e.target.value) })} />
              <button type="button" onClick={() => removeDefect(i)} className="text-red-500 px-2">×</button>
            </div>
          ))}
          {form.defects.length > 0 && (
            <div className="text-xs text-slate-500">
              Sum: {form.defects.reduce((a, d) => a + d.quantity, 0)} / Bad: {form.badQty}
            </div>
          )}
        </div>
        <div>
          <label className="text-xs text-slate-600">Notes</label>
          <textarea className="w-full border rounded px-3 py-2 mt-1" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <div className="flex items-center gap-3">
          <button className="bg-brand-red-600 hover:bg-brand-red-700 text-white px-5 py-2 rounded text-sm">Submit Entry</button>
          {msg && <span className="text-sm text-slate-600">{msg}</span>}
        </div>
      </form>

      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 font-medium">Recent Entries</div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Machine</th><th className="text-left px-4 py-2">Shift</th><th className="text-left px-4 py-2">Date</th><th>Good</th><th>Bad</th><th>Total</th></tr>
          </thead>
          <tbody>
            {recent.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{r.machine?.code}</td>
                <td className="px-4 py-2">{r.shift?.code}</td>
                <td className="px-4 py-2">{r.productionDate?.slice(0, 10)}</td>
                <td className="text-center">{r.goodQty}</td>
                <td className="text-center">{r.badQty}</td>
                <td className="text-center">{r.goodQty + r.badQty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

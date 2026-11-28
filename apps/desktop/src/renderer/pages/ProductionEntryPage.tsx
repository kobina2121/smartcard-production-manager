// apps/desktop/src/renderer/pages/ProductionEntryPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { machineCategoryLabel } from "@scpm/shared";
import { useAuth } from "../App";

export function ProductionEntryPage() {
  const { user } = useAuth();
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
    reason: "",
  });
  const [msg, setMsg] = useState("");
  const [recent, setRecent] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");
  const [historyMachineId, setHistoryMachineId] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotal, setHistoryTotal] = useState(0);
  const historyPageSize = 20;

  useEffect(() => {
    api("/api/machines?pageSize=100").then((r: any) => setMachines(Array.isArray(r?.items) ? r.items : []));
    api("/api/shifts").then((r: any) => setShifts(Array.isArray(r) ? r : []));
    api("/api/defect-categories").then((r: any) => setCats(Array.isArray(r) ? r : []));
    api("/api/shifts/current").then((r: any) => {
      setCurrent(r);
      if (r.shift) setForm((f) => ({ ...f, shiftId: r.shift.id, productionDate: r.productionDate }));
    });
    void loadRecent(1);
  }, []);

  const loadRecent = async (
    page = historyPage,
    filters = { from: historyFrom, to: historyTo, machineId: historyMachineId },
  ) => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(historyPageSize) });
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);
    if (filters.machineId) params.set("machineId", filters.machineId);
    try {
      const result = await api<any>(`/api/production?${params.toString()}`);
      setRecent(Array.isArray(result?.items) ? result.items : []);
      setHistoryTotal(Number(result?.total) || 0);
      setHistoryPage(page);
    } catch (error: any) {
      setMsg(`Could not load production history: ${error?.message || "Unknown error"}`);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm((f) => ({ ...f, goodQty: 0, badQty: 0, notes: "", defects: [], reason: "" }));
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
        ...(editingId ? { reason: form.reason } : {}),
      };
      await api(editingId ? `/api/production/${editingId}` : "/api/production", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      setMsg(editingId ? "Correction saved. The production reports now use the updated entry." : "Entry saved.");
      resetForm();
      void loadRecent(historyPage);
    } catch (e: any) {
      setMsg("Error: " + e.message);
    }
  };

  const editEntry = (entry: any) => {
    setEditingId(entry.id);
    setForm({
      machineId: entry.machineId,
      shiftId: entry.shiftId,
      productionDate: String(entry.productionDate).slice(0, 10),
      goodQty: entry.goodQty,
      badQty: entry.badQty,
      notes: entry.notes || "",
      defects: (entry.defects || []).map((defect: any) => ({
        defectCategoryId: defect.defectCategoryId,
        quantity: defect.quantity,
      })),
      reason: "",
    });
    setMsg(`Editing the ${String(entry.productionDate).slice(0, 10)} entry. Add a correction reason before saving.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteEntry = async (entry: any) => {
    const date = String(entry.productionDate).slice(0, 10);
    if (!window.confirm(`Delete the production entry for ${entry.machine?.code || "this machine"} on ${date}? Its cards will be removed from report totals. This action is recorded in the audit log.`)) return;
    setMsg("");
    try {
      await api(`/api/production/${entry.id}`, { method: "DELETE" });
      setMsg("Entry deleted. Production reports will no longer include it.");
      const nextPage = recent.length === 1 && historyPage > 1 ? historyPage - 1 : historyPage;
      void loadRecent(nextPage);
    } catch (error: any) {
      setMsg(`Could not delete entry: ${error?.message || "Unknown error"}`);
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
        {editingId && <div className="rounded border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">You are correcting a saved production entry. The original values remain visible in the audit log.</div>}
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
        {editingId && <div>
          <label className="text-xs text-slate-600">Reason for correction</label>
          <input className="w-full border rounded px-3 py-2 mt-1" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} minLength={3} maxLength={500} required placeholder="Explain why this saved entry is being corrected" />
        </div>}
        <div className="flex items-center gap-3">
          <button className="bg-brand-red-600 hover:bg-brand-red-700 text-white px-5 py-2 rounded text-sm">{editingId ? "Save correction" : "Submit Entry"}</button>
          {editingId && <button type="button" onClick={resetForm} className="rounded border border-slate-300 px-4 py-2 text-sm">Cancel correction</button>}
          {msg && <span className="text-sm text-slate-600">{msg}</span>}
        </div>
      </form>

      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-medium">Production history</h2>
          <p className="mt-1 text-xs text-slate-500">Find older entries by date or machine. Corrections change the daily, weekly, and monthly totals.</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs text-slate-600">From<input aria-label="History from date" type="date" className="rounded border px-3 py-2 text-sm" value={historyFrom} onChange={(e) => setHistoryFrom(e.target.value)} /></label>
            <label className="grid gap-1 text-xs text-slate-600">To<input aria-label="History to date" type="date" className="rounded border px-3 py-2 text-sm" value={historyTo} onChange={(e) => setHistoryTo(e.target.value)} /></label>
            <label className="grid gap-1 text-xs text-slate-600">Machine<select aria-label="History machine" className="min-w-52 rounded border px-3 py-2 text-sm" value={historyMachineId} onChange={(e) => setHistoryMachineId(e.target.value)}><option value="">All machines</option>{machines.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name}</option>)}</select></label>
            <button type="button" onClick={() => void loadRecent(1)} className="rounded bg-navy-700 px-4 py-2 text-sm text-white">Search history</button>
            <span className="pb-2 text-xs text-slate-500">{historyTotal.toLocaleString()} entries</span>
          </div>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Category / machine</th><th className="text-left px-4 py-2">Shift</th><th className="text-left px-4 py-2">Production date</th><th className="text-right px-4 py-2">Good</th><th className="text-right px-4 py-2">Bad</th><th className="text-right px-4 py-2">Total</th><th className="text-left px-4 py-2">Actions</th></tr>
          </thead>
          <tbody>
            {recent.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{machineCategoryLabel(r.machine?.machineCategory)} · {r.machine?.subcategory || "Unspecified"} · {r.machine?.code} — {r.machine?.name}</td>
                <td className="px-4 py-2">{r.shift?.code}</td>
                <td className="px-4 py-2">{r.productionDate?.slice(0, 10)}</td>
                <td className="px-4 py-2 text-right">{r.goodQty}</td>
                <td className="px-4 py-2 text-right">{r.badQty}</td>
                <td className="px-4 py-2 text-right">{r.goodQty + r.badQty}</td>
                <td className="px-4 py-2"><div className="flex gap-2">
                  {(user?.role === "ADMIN" || user?.role === "SUPERVISOR" || (user?.role === "OPERATOR" && (r.operatorId === user?.id || r.createdById === user?.id) && r.createdAt?.slice(0, 10) === new Date().toISOString().slice(0, 10))) && <button type="button" onClick={() => editEntry(r)} className="rounded border border-slate-300 px-2 py-1 text-xs">Edit</button>}
                  {user?.role === "ADMIN" && <button type="button" onClick={() => void deleteEntry(r)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-700">Delete</button>}
                </div></td>
              </tr>
            ))}
            {!recent.length && <tr><td className="px-4 py-6 text-center text-slate-500" colSpan={7}>No production entries found for these filters.</td></tr>}
          </tbody>
        </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm">
          <span className="text-slate-500">Page {historyPage} of {Math.max(1, Math.ceil(historyTotal / historyPageSize))}</span>
          <div className="flex gap-2"><button type="button" disabled={historyPage <= 1} onClick={() => void loadRecent(historyPage - 1)} className="rounded border px-3 py-1 disabled:opacity-40">Previous</button><button type="button" disabled={historyPage * historyPageSize >= historyTotal} onClick={() => void loadRecent(historyPage + 1)} className="rounded border px-3 py-1 disabled:opacity-40">Next</button></div>
        </div>
      </div>
    </div>
  );
}

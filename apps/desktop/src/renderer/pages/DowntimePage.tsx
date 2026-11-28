// apps/desktop/src/renderer/pages/DowntimePage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { machineCategoryLabel } from "@scpm/shared";

export function DowntimePage() {
  const [items, setItems] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [form, setForm] = useState({ machineId: "", productionDate: new Date().toISOString().slice(0, 10), shiftId: "", startTime: "", endTime: "", reason: "MECHANICAL", notes: "" });

  const load = () => api("/api/downtime?pageSize=50").then((r: any) => setItems(Array.isArray(r?.items) ? r.items : []));
  useEffect(() => {
    load();
    api("/api/machines?pageSize=100").then((r: any) => setMachines(Array.isArray(r?.items) ? r.items : []));
    api("/api/shifts").then((r: any) => setShifts(Array.isArray(r) ? r : []));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await api("/api/downtime", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        startTime: new Date(form.startTime).toISOString(),
        endTime: new Date(form.endTime).toISOString(),
      }),
    });
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Machine Downtime</h1>
      <form onSubmit={submit} className="bg-white p-4 rounded border border-slate-200 grid grid-cols-4 gap-2">
        <select className="border rounded px-2 py-2" value={form.machineId} onChange={(e) => setForm({ ...form, machineId: e.target.value })} required>
          <option value="">Machine</option>
          {machines.map((m) => <option key={m.id} value={m.id}>{machineCategoryLabel(m.machineCategory)} · {m.subcategory || "Unspecified"} · {m.code}</option>)}
        </select>
        <input type="date" className="border rounded px-2 py-2" value={form.productionDate} onChange={(e) => setForm({ ...form, productionDate: e.target.value })} />
        <select className="border rounded px-2 py-2" value={form.shiftId} onChange={(e) => setForm({ ...form, shiftId: e.target.value })} required>
          <option value="">Shift</option>
          {shifts.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
        </select>
        <select className="border rounded px-2 py-2" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
          {["MECHANICAL","ELECTRICAL","MATERIAL","SOFTWARE","MAINTENANCE","OTHER"].map((r) => <option key={r}>{r}</option>)}
        </select>
        <input type="datetime-local" className="border rounded px-2 py-2" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required />
        <input type="datetime-local" className="border rounded px-2 py-2" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required />
        <input className="border rounded px-2 py-2 col-span-2" placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        <button className="bg-brand-red-600 hover:bg-brand-red-700 text-white rounded text-sm">Record</button>
      </form>
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Category / Subcategory</th><th>Machine</th><th>Shift</th><th>Start</th><th>End</th><th>Minutes</th><th>Reason</th></tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{d.machine ? `${machineCategoryLabel(d.machine.machineCategory)} / ${d.machine.subcategory || "Unspecified"}` : "—"}</td>
                <td className="px-4 py-2">{d.machine?.code}</td>
                <td className="text-center">{d.shift?.code}</td>
                <td className="text-center text-xs">{new Date(d.startTime).toLocaleString()}</td>
                <td className="text-center text-xs">{new Date(d.endTime).toLocaleString()}</td>
                <td className="text-center">{d.durationMinutes}</td>
                <td className="text-center">{d.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

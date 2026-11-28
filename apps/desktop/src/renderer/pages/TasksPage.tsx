// apps/desktop/src/renderer/pages/TasksPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { machineCategoryLabel } from "@scpm/shared";

export function TasksPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [form, setForm] = useState({ machineId: "", title: "", targetQty: 0, productionDate: new Date().toISOString().slice(0, 10), shiftId: "", priority: "MEDIUM" });
  const load = () => api("/api/tasks?pageSize=50").then((r: any) => setTasks(Array.isArray(r?.items) ? r.items : []));
  useEffect(() => {
    load();
    api("/api/machines?pageSize=100").then((r: any) => setMachines(Array.isArray(r?.items) ? r.items : []));
    api("/api/shifts").then((r: any) => setShifts(Array.isArray(r) ? r : []));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    await api("/api/tasks", { method: "POST", body: JSON.stringify(form) });
    setForm({ ...form, title: "", targetQty: 0 });
    load();
  };
  const setStatus = async (id: string, status: string) => {
    await api(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Daily Tasks</h1>
      <form onSubmit={create} className="bg-white p-4 rounded border border-slate-200 grid grid-cols-6 gap-2">
        <select className="border rounded px-2 py-2" value={form.machineId} onChange={(e) => setForm({ ...form, machineId: e.target.value })} required>
          <option value="">Machine</option>
          {machines.map((m) => <option key={m.id} value={m.id}>{machineCategoryLabel(m.machineCategory)} · {m.subcategory || "Unspecified"} · {m.code}</option>)}
        </select>
        <input className="border rounded px-2 py-2 col-span-2" placeholder="Task title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <select className="border rounded px-2 py-2" value={form.shiftId} onChange={(e) => setForm({ ...form, shiftId: e.target.value })} required>
          <option value="">Shift</option>
          {shifts.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
        </select>
        <input type="number" className="border rounded px-2 py-2" placeholder="Target" value={form.targetQty} onChange={(e) => setForm({ ...form, targetQty: Number(e.target.value) })} />
        <button className="bg-brand-red-600 hover:bg-brand-red-700 text-white rounded text-sm">Add</button>
      </form>
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Machine</th><th className="text-left px-4 py-2">Title</th><th>Shift</th><th>Target</th><th>Status</th><th></th></tr>
          </thead>
          <tbody>
            {tasks.map((t) => (
              <tr key={t.id} className="border-t border-slate-100">
                <td className="px-4 py-2">{t.machine?.code}</td>
                <td className="px-4 py-2">{t.title}</td>
                <td className="text-center">{t.shift?.code}</td>
                <td className="text-center">{t.targetQty}</td>
                <td className="text-center">
                  <select value={t.status} onChange={(e) => setStatus(t.id, e.target.value)} className="border rounded px-1 py-0.5 text-xs">
                    {["PENDING","IN_PROGRESS","COMPLETED","ON_HOLD"].map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
                <td></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

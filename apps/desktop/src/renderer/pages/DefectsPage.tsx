// apps/desktop/src/renderer/pages/DefectsPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { MachineCategory, machineCategoryLabel } from "@scpm/shared";

export function DefectsPage() {
  const [data, setData] = useState<any>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [machineCategory, setMachineCategory] = useState("");

  const load = () => api(`/api/reports/defects?from=${from}&to=${to}${machineCategory ? `&machineCategory=${machineCategory}` : ""}`).then(setData);
  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Defect Management</h1>
      <div className="flex gap-2 items-end">
        <div><label className="text-xs">From</label><input type="date" className="border rounded px-2 py-1" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="text-xs">To</label><input type="date" className="border rounded px-2 py-1" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <select aria-label="Machine category" className="border rounded px-2 py-1" value={machineCategory} onChange={(e) => setMachineCategory(e.target.value)}>
          <option value="">All categories</option><option value={MachineCategory.PRINTING_SERIALIZATION}>{machineCategoryLabel(MachineCategory.PRINTING_SERIALIZATION)}</option><option value={MachineCategory.MILLING_EMBEDDING}>{machineCategoryLabel(MachineCategory.MILLING_EMBEDDING)}</option>
        </select>
        <button onClick={load} className="bg-navy-700 text-white px-3 py-1 rounded text-sm">Apply</button>
      </div>
      {data && (
        <>
          <div className="bg-white rounded border border-slate-200 p-4">
            <div className="text-sm">Total defective cards: <strong>{data.total}</strong></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white rounded border border-slate-200 p-4">
              <h3 className="font-medium mb-2">By Category</h3>
              <table className="w-full text-sm">
                <tbody>
                  {data.byCategory.map((c: any) => (
                    <tr key={c.code} className="border-t border-slate-100"><td className="py-1">{c.name}</td><td className="text-right">{c.quantity}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-white rounded border border-slate-200 p-4">
              <h3 className="font-medium mb-2">By Machine</h3>
              <table className="w-full text-sm">
                <tbody>
                  {data.byMachine.map((m: any) => (
                  <tr key={m.machineId} className="border-t border-slate-100"><td className="py-1">{machineCategoryLabel(m.machineCategory)} / {m.subcategory || "Unspecified"} · {m.code}</td><td className="text-right">{m.quantity}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

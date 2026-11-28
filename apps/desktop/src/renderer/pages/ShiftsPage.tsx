// apps/desktop/src/renderer/pages/ShiftsPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";

export function ShiftsPage() {
  const [shifts, setShifts] = useState<any[]>([]);
  const load = () => api("/api/shifts").then((r: any) => setShifts(Array.isArray(r) ? r : []));
  useEffect(() => { load(); }, []);

  const update = async (id: string, patch: any) => {
    await api(`/api/shifts/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Shift Management</h1>
      <div className="bg-white rounded border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr><th className="text-left px-4 py-2">Shift</th><th>Start</th><th>End</th><th>Crosses Midnight</th><th>Active</th><th></th></tr>
          </thead>
          <tbody>
            {shifts.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-4 py-2 font-medium">{s.name}</td>
                <td className="text-center">{s.startTime}</td>
                <td className="text-center">{s.endTime}</td>
                <td className="text-center">{s.crossesMidnight ? "Yes" : "No"}</td>
                <td className="text-center">{s.isActive ? "Yes" : "No"}</td>
                <td className="text-center">
                  <button
                    onClick={() => {
                      const st = prompt("Start time HH:mm", s.startTime);
                      const en = prompt("End time HH:mm", s.endTime);
                      if (st && en) update(s.id, { startTime: st, endTime: en });
                    }}
                    className="text-blue-600 text-xs"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

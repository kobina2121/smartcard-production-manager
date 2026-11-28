// apps/desktop/src/renderer/pages/MachineDetailPage.tsx
import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../lib/api";
import { machineCategoryLabel } from "@scpm/shared";

export function MachineDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setError("");
    api<any>(`/api/reports/machine/${id}`)
      .then((result) => {
        if (!result?.machine || !result?.daily?.totals || !result?.weekly?.totals || !result?.monthly?.totals) {
          throw new Error("The machine report returned incomplete data.");
        }
        setData({ ...result, weekly: { ...result.weekly, days: Array.isArray(result.weekly.days) ? result.weekly.days : [] } });
      })
      .catch((e: any) => setError(e?.message || "Could not load this machine report."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div>Loading...</div>;
  if (error) return <div role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">Could not load machine report: {error}</div>;
  if (!data) return <div>Not found</div>;

  const m = data.machine;
  const d = data.daily.totals;
  const w = data.weekly.totals;
  const mo = data.monthly.totals;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{machineCategoryLabel(m.machineCategory)} / {m.subcategory || "Unspecified"} · {m.code} — {m.name}</h1>
      <div className="grid grid-cols-3 gap-4">
        <Stat label="Today Good" value={d.good} />
        <Stat label="Today Bad" value={d.bad} />
        <Stat label="Today Total" value={d.total} />
        <Stat label="Today Good %" value={d.goodRate + "%"} />
        <Stat label="Today Defect %" value={d.defectRate + "%"} />
        <Stat label="Weekly Good" value={w.good} />
        <Stat label="Weekly Good %" value={w.goodRate + "%"} />
        <Stat label="Monthly Good" value={mo.good} />
        <Stat label="Monthly Good %" value={mo.goodRate + "%"} />
      </div>
      <div className="bg-white rounded border border-slate-200 p-4">
        <h2 className="font-medium mb-2">Weekly by Day</h2>
        <table className="w-full text-sm">
          <thead><tr><th className="text-left">Date</th><th>Good</th><th>Bad</th><th>Total</th><th>Good %</th><th>Defect %</th></tr></thead>
          <tbody>
            {data.weekly.days.map((x: any) => (
              <tr key={x.date} className="border-t border-slate-100">
                <td>{x.date}</td><td className="text-center">{x.good}</td><td className="text-center">{x.bad}</td><td className="text-center">{x.total}</td><td className="text-center">{x.goodRate}%</td><td className="text-center">{x.defectRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: any }) {
  return (
    <div className="bg-white rounded border border-slate-200 p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-xl font-bold mt-1">{value}</div>
    </div>
  );
}

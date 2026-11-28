// apps/desktop/src/renderer/pages/OverviewPage.tsx
import React, { useEffect, useState } from "react";
import { api } from "../lib/api";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

export function OverviewPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    api(`/api/reports/department?from=${today}`)
      .then((result: any) => setData({ ...result, machines: Array.isArray(result?.machines) ? result.machines : [] }))
      .catch((e: any) => setError(e?.message || "Could not load the overview."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div>Loading...</div>;
  if (error) return <div role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700">Could not load overview: {error}</div>;
  if (!data) return <div>No data</div>;

  const t = data.today;
  const cards = [
    { label: "Total Processed Today", value: t.total, color: "text-slate-800" },
    { label: "Good Cards Today", value: t.good, color: "text-emerald-600" },
    { label: "Good Card %", value: t.goodRate + "%", color: "text-emerald-600" },
    { label: "Bad Cards Today", value: t.bad, color: "text-red-600" },
    { label: "Defect %", value: t.defectRate + "%", color: "text-amber-600" },
    { label: "Weekly Total", value: data.weekly.total, color: "text-slate-800" },
    { label: "Monthly Total", value: data.monthly.total, color: "text-slate-800" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Department Overview</h1>
      <div className="grid grid-cols-3 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-lg p-5 shadow-sm border border-slate-200">
            <div className="text-xs text-slate-500">{c.label}</div>
            <div className={`text-2xl font-bold mt-1 ${c.color}`}>{c.value}</div>
          </div>
        ))}
      </div>
      <div className="bg-white rounded-lg p-5 shadow-sm border border-slate-200">
        <h2 className="font-medium mb-3">Production by Machine (Today)</h2>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data.machines}>
            <XAxis dataKey="code" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="good" stackId="a" fill="#10b981" name="Good" />
            <Bar dataKey="bad" stackId="a" fill="#ef4444" name="Bad" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

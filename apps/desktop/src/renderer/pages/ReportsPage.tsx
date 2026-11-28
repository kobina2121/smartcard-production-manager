import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MachineCategory, machineCategoryLabel } from "@scpm/shared";
import { api } from "../lib/api";

type ReportPeriod = "daily" | "weekly" | "monthly";
type PeriodTotal = { good: number; bad: number; total: number; goodRate: number; defectRate: number };

const numberFormat = new Intl.NumberFormat();
const formatNumber = (value: number) => numberFormat.format(value ?? 0);
const categoryValue = (row: any) => row.machineCategory ?? (
  row.machineType === "PRINTING" ? MachineCategory.PRINTING_SERIALIZATION :
  row.machineType === "MILLING" ? MachineCategory.MILLING_EMBEDDING : row.machineType
);

export function ReportsPage() {
  const [type, setType] = useState<ReportPeriod>("daily");
  const [from, setFrom] = useState(new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<{ key: string; data: any } | null>(null);
  const [machineCategory, setMachineCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const requestId = useRef(0);
  const queryKey = `${type}|${from}|${machineCategory}`;
  // Never render a report for the previous filters while the next request is
  // starting. Daily data has no `days` array, so stale data can crash weekly view.
  const data = report?.key === queryKey ? report.data : null;

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setReport(null);
    setError("");
    setLoading(true);
    try {
      const category = machineCategory ? `&machineCategory=${encodeURIComponent(machineCategory)}` : "";
      const result = await api<any>(`/api/reports/${type}?from=${encodeURIComponent(from)}${category}`);
      const response = {
        ...result,
        byMachineCategory: (Array.isArray(result?.byMachineCategory) ? result.byMachineCategory : Array.isArray(result?.byMachineType) ? result.byMachineType : [])
          .map((row: any) => ({ ...row, machineCategory: categoryValue(row) })),
        bySubcategory: Array.isArray(result?.bySubcategory) ? result.bySubcategory.map((row: any) => ({ ...row, machineCategory: categoryValue(row) })) : [],
        machines: Array.isArray(result?.machines) ? result.machines.map((row: any) => ({ ...row, machineCategory: categoryValue(row) })) : [],
        byMachine: Array.isArray(result?.byMachine) ? result.byMachine.map((row: any) => ({ ...row, machineCategory: categoryValue(row) })) : [],
      };
      const complete = response.totals && (type === "daily"
        ? Array.isArray(result?.machines)
        : Array.isArray(result?.days) && Array.isArray(result?.byMachine));
      if (!complete) throw new Error(`The ${type} report returned incomplete data. Refresh the report or restart the app server.`);
      if (currentRequest === requestId.current) setReport({ key: queryKey, data: response });
    } catch (e: any) {
      if (currentRequest === requestId.current) setError(e?.message || "Could not load this report.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [type, from, machineCategory, queryKey]);

  // Keep the report in sync with every filter. In particular, category changes
  // must fetch a new report instead of leaving an empty page behind.
  useEffect(() => { void load(); }, [load]);

  const exportFile = async (kind: "excel" | "pdf") => {
    setError("");
    setExporting(true);
    try {
      const categoryFilter = machineCategory ? `&machineCategory=${encodeURIComponent(machineCategory)}` : "";
      const baseUrl = (window as any).scpm ? await (window as any).scpm.getServerUrl() : "http://localhost:4000";
      const url = `${baseUrl}/api/reports/export/${kind}?from=${encodeURIComponent(from)}${categoryFilter}`;
      const token = localStorage.getItem("scpm_token");
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error("Could not export this report. Try refreshing and exporting again.");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `production-report-${from}.${kind === "excel" ? "xlsx" : "pdf"}`;
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch (e: any) {
      setError(e?.message || "Could not export this report.");
    } finally {
      setExporting(false);
    }
  };

  const periodLabel = type === "daily" ? "Daily" : type === "weekly" ? "Weekly" : "Monthly";
  const periodDescription = data
    ? type === "daily" ? `Production date: ${data.date}`
      : `Period covered: ${data.from} to ${data.to}`
    : "Choose a period, date, and category to view production totals.";
  const hasRecords = data && (type === "daily" ? data.machines.length > 0 : data.byMachine.length > 0);

  const SummaryCard = ({ title, value, detail, tone }: { title: string; value: string; detail: string; tone: string }) => (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="text-sm text-slate-500">{title}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-500">{detail}</div>
    </div>
  );

  const TotalsTable = ({ title, description, groups, emptyMessage }: { title: string; description: string; groups: any[]; emptyMessage: string }) => (
    <section className="rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3">
        <h2 className="font-semibold text-slate-800">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      {groups.length ? <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr>
            <th className="px-4 py-2 text-left">Category</th><th className="px-4 py-2 text-left">Subcategory</th>
            <th className="px-4 py-2 text-right">Good cards</th><th className="px-4 py-2 text-right">Bad cards</th>
            <th className="px-4 py-2 text-right">Total cards</th><th className="px-4 py-2 text-right">Good rate</th><th className="px-4 py-2 text-right">Defect rate</th>
          </tr></thead>
          <tbody>{groups.map((group: any, index: number) => <tr key={`${group.machineCategory}-${group.subcategory}-${index}`} className="border-t border-slate-100">
            <td className="px-4 py-2">{machineCategoryLabel(group.machineCategory)}</td>
            <td className="px-4 py-2">{group.subcategory || "Unassigned subcategory"}</td>
            <td className="px-4 py-2 text-right">{formatNumber(group.good)}</td><td className="px-4 py-2 text-right">{formatNumber(group.bad)}</td>
            <td className="px-4 py-2 text-right font-medium">{formatNumber(group.total)}</td><td className="px-4 py-2 text-right">{group.goodRate}%</td><td className="px-4 py-2 text-right">{group.defectRate}%</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="px-4 py-4 text-sm text-slate-500">{emptyMessage}</p>}
    </section>
  );

  return <div className="space-y-5">
    <header>
      <h1 className="text-2xl font-semibold text-slate-900">Production Reports</h1>
      <p className="mt-1 text-sm text-slate-500">Review good and bad card counts, quality rates, and production totals.</p>
      <p className="mt-2 text-sm text-slate-600">To correct or remove a past production entry, <Link to="/production" className="font-medium text-navy-700 underline">open production history</Link>. Report totals update from those entries.</p>
    </header>

    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-3 font-semibold text-slate-800">Report filters</h2>
      <div className="flex items-end gap-3 flex-wrap">
        <label className="grid gap-1 text-xs font-medium text-slate-600">Report period
          <select aria-label="Report period" className="min-w-36 rounded border border-slate-300 px-3 py-2 text-sm text-slate-800" value={type} onChange={(e) => setType(e.target.value as ReportPeriod)}>
            <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">Date to report
          <input aria-label="Report date" type="date" className="rounded border border-slate-300 px-3 py-2 text-sm text-slate-800" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">Machine category
          <select aria-label="Machine category" className="min-w-56 rounded border border-slate-300 px-3 py-2 text-sm text-slate-800" value={machineCategory} onChange={(e) => setMachineCategory(e.target.value)}>
            <option value="">All categories</option>
            <option value={MachineCategory.MILLING_EMBEDDING}>{machineCategoryLabel(MachineCategory.MILLING_EMBEDDING)}</option>
            <option value={MachineCategory.PRINTING_SERIALIZATION}>{machineCategoryLabel(MachineCategory.PRINTING_SERIALIZATION)}</option>
          </select>
        </label>
        <button onClick={() => void load()} disabled={loading} className="rounded bg-navy-700 px-4 py-2 text-sm text-white hover:bg-navy-900 disabled:opacity-50">{loading ? "Refreshing…" : "Refresh report"}</button>
        <button onClick={() => void exportFile("excel")} disabled={exporting} className="rounded bg-brand-red-600 px-4 py-2 text-sm text-white hover:bg-brand-red-700 disabled:opacity-50">Export Excel</button>
        <button onClick={() => void exportFile("pdf")} disabled={exporting} className="rounded bg-navy-700 px-4 py-2 text-sm text-white hover:bg-navy-900 disabled:opacity-50">Export PDF</button>
      </div>
      <p className="mt-2 text-xs text-slate-500">The report refreshes automatically when you change a filter.</p>
      <p className="mt-3 text-sm text-slate-500">{periodDescription} {machineCategory ? `· ${machineCategoryLabel(machineCategory)}` : "· All machine categories"}</p>
    </section>

    {error && <div role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {loading && <div role="status" className="rounded border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">Loading {periodLabel.toLowerCase()} production report…</div>}

    {data && <>
      <section>
        <div className="mb-3">
          <h2 className="font-semibold text-slate-800">{periodLabel} summary</h2>
          <p className="text-xs text-slate-500">Good rate = good cards ÷ total cards. Defect rate = bad cards ÷ total cards.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <SummaryCard title="Total cards processed" value={formatNumber(data.totals.total)} detail="Good cards plus bad cards" tone="text-slate-900" />
          <SummaryCard title="Good cards" value={formatNumber(data.totals.good)} detail={`${data.totals.goodRate}% of all cards`} tone="text-emerald-700" />
          <SummaryCard title="Bad cards" value={formatNumber(data.totals.bad)} detail={`${data.totals.defectRate}% defect rate`} tone="text-red-700" />
        </div>
      </section>

      {!hasRecords && <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No production entries were found for this period and category. The totals above are zero.</div>}

      <TotalsTable title="Totals by category" description="Combined output from every machine in each top-level category." groups={data.byMachineCategory} emptyMessage="No category totals for this selection." />
      <TotalsTable title="Totals by machine type" description="Each subcategory is a machine type within its category." groups={data.bySubcategory} emptyMessage="No machine type totals for this selection." />

      {type === "daily" && <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3"><h2 className="font-semibold text-slate-800">Daily output by machine</h2><p className="mt-1 text-xs text-slate-500">Each row shows one machine’s cards for the selected date.</p></div>
        {data.machines.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-2 text-left">Category</th><th className="px-4 py-2 text-left">Machine type</th><th className="px-4 py-2 text-left">Machine</th><th className="px-4 py-2 text-right">Good cards</th><th className="px-4 py-2 text-right">Bad cards</th><th className="px-4 py-2 text-right">Total cards</th><th className="px-4 py-2 text-right">Good rate</th><th className="px-4 py-2 text-right">Defect rate</th></tr></thead>
          <tbody>{data.machines.map((machine: any) => <tr key={machine.machineId} className="border-t border-slate-100">
            <td className="px-4 py-2">{machineCategoryLabel(machine.machineCategory)}</td><td className="px-4 py-2">{machine.subcategory || "Unassigned"}</td><td className="px-4 py-2">{machine.code} — {machine.name}</td>
            <td className="px-4 py-2 text-right">{formatNumber(machine.good)}</td><td className="px-4 py-2 text-right">{formatNumber(machine.bad)}</td><td className="px-4 py-2 text-right font-medium">{formatNumber(machine.total)}</td><td className="px-4 py-2 text-right">{machine.goodRate}%</td><td className="px-4 py-2 text-right">{machine.defectRate}%</td>
          </tr>)}</tbody>
          <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-semibold"><tr><td className="px-4 py-2" colSpan={3}>Daily total</td><td className="px-4 py-2 text-right">{formatNumber(data.totals.good)}</td><td className="px-4 py-2 text-right">{formatNumber(data.totals.bad)}</td><td className="px-4 py-2 text-right">{formatNumber(data.totals.total)}</td><td className="px-4 py-2 text-right">{data.totals.goodRate}%</td><td className="px-4 py-2 text-right">{data.totals.defectRate}%</td></tr></tfoot>
        </table></div> : <p className="px-4 py-4 text-sm text-slate-500">No machine output to show.</p>}
      </section>}

      {(type === "weekly" || type === "monthly") && <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-4 py-3"><h2 className="font-semibold text-slate-800">Cards produced each day</h2><p className="mt-1 text-xs text-slate-500">Daily counts across the selected period, including days with no production.</p></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="px-4 py-2 text-left">Production date</th><th className="px-4 py-2 text-right">Good cards</th><th className="px-4 py-2 text-right">Bad cards</th><th className="px-4 py-2 text-right">Total cards</th><th className="px-4 py-2 text-right">Good rate</th><th className="px-4 py-2 text-right">Defect rate</th></tr></thead>
          <tbody>{data.days.map((day: any) => <tr key={day.date} className="border-t border-slate-100"><td className="px-4 py-2">{day.date}</td><td className="px-4 py-2 text-right">{formatNumber(day.good)}</td><td className="px-4 py-2 text-right">{formatNumber(day.bad)}</td><td className="px-4 py-2 text-right font-medium">{formatNumber(day.total)}</td><td className="px-4 py-2 text-right">{day.goodRate}%</td><td className="px-4 py-2 text-right">{day.defectRate}%</td></tr>)}</tbody>
          <tfoot className="border-t-2 border-slate-300 bg-slate-50 font-semibold"><tr><td className="px-4 py-2">{periodLabel} total</td><td className="px-4 py-2 text-right">{formatNumber(data.totals.good)}</td><td className="px-4 py-2 text-right">{formatNumber(data.totals.bad)}</td><td className="px-4 py-2 text-right">{formatNumber(data.totals.total)}</td><td className="px-4 py-2 text-right">{data.totals.goodRate}%</td><td className="px-4 py-2 text-right">{data.totals.defectRate}%</td></tr></tfoot>
        </table></div>
      </section>}
    </>}
  </div>;
}

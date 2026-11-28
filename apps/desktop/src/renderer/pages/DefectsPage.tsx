import React, { useCallback, useEffect, useRef, useState } from "react";
import { MachineCategory, machineCategoryLabel } from "@scpm/shared";
import { api } from "../lib/api";

const numberFormat = new Intl.NumberFormat();
const formatNumber = (value: number) => numberFormat.format(value ?? 0);

export function DefectsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [data, setData] = useState<any>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [machineCategory, setMachineCategory] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    if (from > to) {
      setData(null);
      setLoading(false);
      setError("The start date must be before or the same as the end date.");
      return;
    }
    setData(null);
    setError("");
    setLoading(true);
    try {
      const category = machineCategory ? `&machineCategory=${encodeURIComponent(machineCategory)}` : "";
      const result = await api<any>(`/api/reports/defects?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}${category}`);
      const normalized = {
        ...result,
        byCategory: Array.isArray(result?.byCategory) ? result.byCategory : [],
        byMachine: Array.isArray(result?.byMachine) ? result.byMachine : [],
      };
      if (currentRequest === requestId.current) setData(normalized);
    } catch (e: any) {
      if (currentRequest === requestId.current) setError(e?.message || "Could not load defect data.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [from, to, machineCategory]);

  useEffect(() => { void load(); }, [load]);

  return <div className="space-y-5">
    <header>
      <h1 className="text-2xl font-semibold text-slate-900">Defect Management</h1>
      <p className="mt-1 text-sm text-slate-500">Review bad cards and see how many have been assigned a defect classification.</p>
    </header>

    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h2 className="mb-3 font-semibold text-slate-800">Report filters</h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium text-slate-600">From
          <input type="date" aria-label="From" className="rounded border border-slate-300 px-3 py-2 text-sm text-slate-800" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">To
          <input type="date" aria-label="To" className="rounded border border-slate-300 px-3 py-2 text-sm text-slate-800" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-medium text-slate-600">Machine category
          <select aria-label="Machine category" className="min-w-56 rounded border border-slate-300 px-3 py-2 text-sm text-slate-800" value={machineCategory} onChange={(e) => setMachineCategory(e.target.value)}>
            <option value="">All categories</option>
            <option value={MachineCategory.PRINTING_SERIALIZATION}>{machineCategoryLabel(MachineCategory.PRINTING_SERIALIZATION)}</option>
            <option value={MachineCategory.MILLING_EMBEDDING}>{machineCategoryLabel(MachineCategory.MILLING_EMBEDDING)}</option>
          </select>
        </label>
        <button onClick={() => void load()} disabled={loading} className="rounded bg-navy-700 px-4 py-2 text-sm text-white hover:bg-navy-900 disabled:opacity-50">{loading ? "Refreshing…" : "Refresh"}</button>
      </div>
      <p className="mt-2 text-xs text-slate-500">Results update automatically when you change a filter.</p>
    </section>

    {error && <div role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">Could not load defect data: {error}</div>}
    {loading && <div role="status" className="rounded border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">Loading defect data…</div>}

    {data && <>
      <section>
        <div className="mb-3">
          <h2 className="font-semibold text-slate-800">Defect summary</h2>
          <p className="text-xs text-slate-500">Bad-card totals come from production entries. Classifications describe the recorded reasons for those bad cards.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <SummaryCard label="Bad cards recorded" value={data.totalBadCards} tone="text-red-700" />
          <SummaryCard label="Cards with a classification" value={data.totalClassifiedCards} tone="text-slate-900" />
          <SummaryCard label="Cards not yet classified" value={data.unclassifiedBadCards} tone={data.unclassifiedBadCards > 0 ? "text-amber-700" : "text-emerald-700"} />
        </div>
        {data.unclassifiedBadCards > 0 && <div className="mt-3 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Some bad cards do not have a defect classification. Add defect details to the production entries to show their causes here.</div>}
        {data.totalBadCards === 0 && data.totalClassifiedCards === 0 && <div className="mt-3 rounded border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">No bad cards were recorded for this date range and category.</div>}
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <DataTable title="Bad cards by defect classification" description="Counts only cards that were assigned a defect reason." emptyMessage="No defect classifications were recorded for this selection." headers={["Defect classification", "Cards"]}>
          {data.byCategory.map((category: any) => <tr key={category.code} className="border-t border-slate-100"><td className="px-4 py-2">{category.name}</td><td className="px-4 py-2 text-right">{formatNumber(category.quantity)}</td></tr>)}
        </DataTable>
        <DataTable title="Bad cards by machine" description="Compare recorded bad cards with the portion that has a classification." emptyMessage="No production entries found for this selection." headers={["Category / machine type", "Machine", "Bad cards", "Classified", "Unclassified"]}>
          {data.byMachine.map((machine: any) => <tr key={machine.machineId} className="border-t border-slate-100">
            <td className="px-4 py-2">{machineCategoryLabel(machine.machineCategory)} / {machine.subcategory || "Unassigned"}</td>
            <td className="px-4 py-2">{machine.code} — {machine.name}</td>
            <td className="px-4 py-2 text-right">{formatNumber(machine.badCards)}</td>
            <td className="px-4 py-2 text-right">{formatNumber(machine.classifiedCards)}</td>
            <td className="px-4 py-2 text-right">{formatNumber(machine.unclassifiedBadCards)}</td>
          </tr>)}
        </DataTable>
      </section>
    </>}
  </div>;
}

function SummaryCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return <div className="rounded-lg border border-slate-200 bg-white p-4">
    <div className="text-sm text-slate-500">{label}</div>
    <div className={`mt-1 text-2xl font-semibold ${tone}`}>{formatNumber(value)}</div>
  </div>;
}

function DataTable({ title, description, emptyMessage, headers, children }: { title: string; description: string; emptyMessage: string; headers: string[]; children: React.ReactNode }) {
  const hasRows = React.Children.count(children) > 0;
  return <section className="rounded-lg border border-slate-200 bg-white">
    <div className="border-b border-slate-100 px-4 py-3"><h2 className="font-semibold text-slate-800">{title}</h2><p className="mt-1 text-xs text-slate-500">{description}</p></div>
    {hasRows ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
      <thead className="bg-slate-50 text-slate-600"><tr>{headers.map((header) => <th key={header} className="px-4 py-2 text-left">{header}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table></div> : <p className="px-4 py-4 text-sm text-slate-500">{emptyMessage}</p>}
  </section>;
}

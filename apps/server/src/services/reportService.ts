// apps/server/src/services/reportService.ts
import { prisma } from "../lib/prisma.js";
import { weekRange, monthRange } from "@scpm/shared";

export interface AggRow {
  machineId: string;
  machineCode?: string;
  machineName?: string;
  machineCategory: string;
  subcategory: string | null;
  shiftId: string;
  shiftCode?: string;
  productionDate: string;
  good: number;
  bad: number;
  total: number;
  goodRate: number;
  defectRate: number;
}

const rate = (quantity: number, total: number) => total ? Math.round((quantity / total) * 10000) / 100 : 0;

async function baseRecords(from: string, to: string, machineId?: string, shiftId?: string, machineCategory?: string) {
  const where: any = {
    isDeleted: false,
    productionDate: { gte: new Date(from), lte: new Date(to) },
  };
  if (machineId) where.machineId = machineId;
  if (shiftId) where.shiftId = shiftId;
  if (machineCategory) where.machine = { is: { machineCategory } };
  return prisma.productionRecord.findMany({
    where,
    include: { machine: true, shift: true },
  });
}

export async function aggregateByMachineShiftDate(from: string, to: string, machineId?: string, shiftId?: string, machineCategory?: string): Promise<AggRow[]> {
  const recs = await baseRecords(from, to, machineId, shiftId, machineCategory);
  const map = new Map<string, AggRow>();
  for (const r of recs) {
    const key = `${r.machineId}|${r.shiftId}|${r.productionDate.toISOString().slice(0, 10)}`;
    const row = map.get(key) ?? {
      machineId: r.machineId,
      machineCode: r.machine.code,
      machineName: r.machine.name,
      machineCategory: r.machine.machineCategory,
      subcategory: r.machine.subcategory,
      shiftId: r.shiftId,
      shiftCode: r.shift.code,
      productionDate: r.productionDate.toISOString().slice(0, 10),
      good: 0,
      bad: 0,
      total: 0,
      goodRate: 0,
      defectRate: 0,
    };
    row.good += r.goodQty;
    row.bad += r.badQty;
    row.total = row.good + row.bad;
    row.goodRate = rate(row.good, row.total);
    row.defectRate = rate(row.bad, row.total);
    map.set(key, row);
  }
  return Array.from(map.values());
}

function totalsByMachineCategory(rows: Pick<AggRow, "machineCategory" | "good" | "bad" | "total">[]) {
  const map = new Map<string, { machineCategory: string; good: number; bad: number; total: number }>();
  for (const row of rows) {
    const totals = map.get(row.machineCategory) ?? { machineCategory: row.machineCategory, good: 0, bad: 0, total: 0 };
    totals.good += row.good;
    totals.bad += row.bad;
    totals.total += row.total;
    map.set(row.machineCategory, totals);
  }
  return Array.from(map.values()).map((totals) => ({
    ...totals,
    goodRate: rate(totals.good, totals.total),
    defectRate: rate(totals.bad, totals.total),
  })).sort((a, b) => a.machineCategory.localeCompare(b.machineCategory));
}

function totalsBySubcategory(rows: Pick<AggRow, "machineCategory" | "subcategory" | "good" | "bad" | "total">[]) {
  const map = new Map<string, { machineCategory: string; subcategory: string | null; good: number; bad: number; total: number }>();
  for (const row of rows) {
    const key = `${row.machineCategory}|${row.subcategory ?? ""}`;
    const totals = map.get(key) ?? { machineCategory: row.machineCategory, subcategory: row.subcategory, good: 0, bad: 0, total: 0 };
    totals.good += row.good;
    totals.bad += row.bad;
    totals.total += row.total;
    map.set(key, totals);
  }
  return Array.from(map.values()).map((totals) => ({
    ...totals,
    goodRate: rate(totals.good, totals.total),
    defectRate: rate(totals.bad, totals.total),
  })).sort((a, b) => `${a.machineCategory}|${a.subcategory ?? ""}`.localeCompare(`${b.machineCategory}|${b.subcategory ?? ""}`));
}

export async function dailySummary(date: string, machineId?: string, machineCategory?: string) {
  const rows = await aggregateByMachineShiftDate(date, date, machineId, undefined, machineCategory);
  // by machine
  const byMachine = new Map<string, { machineId: string; code: string; name: string; machineCategory: string; subcategory: string | null; good: number; bad: number; total: number; byShift: Record<string, { good: number; bad: number }> }>();
  for (const r of rows) {
    const m = byMachine.get(r.machineId) ?? {
      machineId: r.machineId,
      code: r.machineCode!,
      name: r.machineName!,
      machineCategory: r.machineCategory,
      subcategory: r.subcategory,
      good: 0,
      bad: 0,
      total: 0,
      byShift: {},
    };
    m.good += r.good;
    m.bad += r.bad;
    m.total = m.good + m.bad;
    m.byShift[r.shiftCode!] = m.byShift[r.shiftCode!] ?? { good: 0, bad: 0 };
    m.byShift[r.shiftCode!]!.good += r.good;
    m.byShift[r.shiftCode!]!.bad += r.bad;
    byMachine.set(r.machineId, m);
  }
  const machines = Array.from(byMachine.values()).map((m) => ({
    ...m,
    goodRate: rate(m.good, m.total),
    defectRate: rate(m.bad, m.total),
  }));
  const totals = machines.reduce(
    (a, m) => ({ good: a.good + m.good, bad: a.bad + m.bad, total: a.total + m.total }),
    { good: 0, bad: 0, total: 0 },
  );
  return {
    date,
    machines,
    byMachineCategory: totalsByMachineCategory(rows),
    bySubcategory: totalsBySubcategory(rows),
    totals: { ...totals, goodRate: rate(totals.good, totals.total), defectRate: rate(totals.bad, totals.total) },
  };
}

export async function weeklySummary(date: string, machineId?: string, machineCategory?: string) {
  const { from, to } = weekRange(date);
  const rows = await aggregateByMachineShiftDate(from, to, machineId, undefined, machineCategory);
  // group by day
  const days: Record<string, { good: number; bad: number; total: number }> = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(from);
    d.setUTCDate(d.getUTCDate() + i);
    const ds = d.toISOString().slice(0, 10);
    days[ds] = { good: 0, bad: 0, total: 0 };
  }
  for (const r of rows) {
    if (!days[r.productionDate]) days[r.productionDate] = { good: 0, bad: 0, total: 0 };
    days[r.productionDate]!.good += r.good;
    days[r.productionDate]!.bad += r.bad;
    days[r.productionDate]!.total += r.total;
  }
  const totals = Object.values(days).reduce((a, d) => ({ good: a.good + d.good, bad: a.bad + d.bad, total: a.total + d.total }), { good: 0, bad: 0, total: 0 });
  // shift breakdown
  const byShift: Record<string, { good: number; bad: number; total: number }> = {};
  for (const r of rows) {
    byShift[r.shiftCode!] = byShift[r.shiftCode!] ?? { good: 0, bad: 0, total: 0 };
    byShift[r.shiftCode!]!.good += r.good;
    byShift[r.shiftCode!]!.bad += r.bad;
    byShift[r.shiftCode!]!.total += r.total;
  }
  // machine comparison
  const byMachine = new Map<string, { machineId: string; code: string; name: string; good: number; bad: number; total: number }>();
  for (const r of rows) {
    const m = byMachine.get(r.machineId) ?? { machineId: r.machineId, code: r.machineCode!, name: r.machineName!, good: 0, bad: 0, total: 0 };
    m.good += r.good; m.bad += r.bad; m.total += r.total;
    byMachine.set(r.machineId, m);
  }
  return {
    from,
    to,
    days: Object.entries(days).map(([date, v]) => ({ date, ...v, goodRate: rate(v.good, v.total), defectRate: rate(v.bad, v.total) })),
    byMachineCategory: totalsByMachineCategory(rows),
    bySubcategory: totalsBySubcategory(rows),
    totals: { ...totals, goodRate: rate(totals.good, totals.total), defectRate: rate(totals.bad, totals.total) },
    byShift: Object.entries(byShift).map(([code, v]) => ({ code, ...v, goodRate: rate(v.good, v.total), defectRate: rate(v.bad, v.total) })),
    byMachine: Array.from(byMachine.values()).map((m) => ({ ...m, goodRate: rate(m.good, m.total), defectRate: rate(m.bad, m.total) })),
  };
}

export async function monthlySummary(date: string, machineId?: string, machineCategory?: string) {
  const { from, to } = monthRange(date);
  const rows = await aggregateByMachineShiftDate(from, to, machineId, undefined, machineCategory);
  const days: Record<string, { good: number; bad: number; total: number }> = {};
  // build all days in month
  const start = new Date(from);
  const end = new Date(to);
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    days[d.toISOString().slice(0, 10)] = { good: 0, bad: 0, total: 0 };
  }
  for (const r of rows) {
    if (!days[r.productionDate]) days[r.productionDate] = { good: 0, bad: 0, total: 0 };
    days[r.productionDate]!.good += r.good;
    days[r.productionDate]!.bad += r.bad;
    days[r.productionDate]!.total += r.total;
  }
  const totals = Object.values(days).reduce((a, d) => ({ good: a.good + d.good, bad: a.bad + d.bad, total: a.total + d.total }), { good: 0, bad: 0, total: 0 });
  const byShift: Record<string, { good: number; bad: number; total: number }> = {};
  for (const r of rows) {
    byShift[r.shiftCode!] = byShift[r.shiftCode!] ?? { good: 0, bad: 0, total: 0 };
    byShift[r.shiftCode!]!.good += r.good;
    byShift[r.shiftCode!]!.bad += r.bad;
    byShift[r.shiftCode!]!.total += r.total;
  }
  const byMachine = new Map<string, { machineId: string; code: string; name: string; good: number; bad: number; total: number }>();
  for (const r of rows) {
    const m = byMachine.get(r.machineId) ?? { machineId: r.machineId, code: r.machineCode!, name: r.machineName!, good: 0, bad: 0, total: 0 };
    m.good += r.good; m.bad += r.bad; m.total += r.total;
    byMachine.set(r.machineId, m);
  }
  return {
    from,
    to,
    days: Object.entries(days).map(([date, v]) => ({ date, ...v, goodRate: rate(v.good, v.total), defectRate: rate(v.bad, v.total) })),
    byMachineCategory: totalsByMachineCategory(rows),
    bySubcategory: totalsBySubcategory(rows),
    totals: { ...totals, goodRate: rate(totals.good, totals.total), defectRate: rate(totals.bad, totals.total) },
    byShift: Object.entries(byShift).map(([code, v]) => ({ code, ...v, goodRate: rate(v.good, v.total), defectRate: rate(v.bad, v.total) })),
    byMachine: Array.from(byMachine.values()).map((m) => ({ ...m, goodRate: rate(m.good, m.total), defectRate: rate(m.bad, m.total) })),
  };
}

export async function departmentSummary(date: string, machineCategory?: string) {
  const daily = await dailySummary(date, undefined, machineCategory);
  // weekly & monthly totals
  const weekly = await weeklySummary(date, undefined, machineCategory);
  const monthly = await monthlySummary(date, undefined, machineCategory);
  return {
    date,
    today: daily.totals,
    machines: daily.machines,
    byMachineCategory: daily.byMachineCategory,
    bySubcategory: daily.bySubcategory,
    weekly: weekly.totals,
    monthly: monthly.totals,
  };
}

export async function defectSummary(from: string, to: string, machineId?: string, machineCategory?: string) {
  const typedMachineIds = machineCategory
    ? (await prisma.machine.findMany({ where: { machineCategory: machineCategory as any }, select: { id: true } })).map((machine) => machine.id)
    : undefined;
  const selectedMachineIds = typedMachineIds
    ? typedMachineIds.filter((id) => !machineId || id === machineId)
    : machineId ? [machineId] : undefined;
  const endExclusive = new Date(to);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  const recordWhere: any = {
    isDeleted: false,
    productionDate: { gte: new Date(from), lt: endExclusive },
    ...(selectedMachineIds ? { machineId: { in: selectedMachineIds } } : {}),
  };
  const [records, defects] = await Promise.all([
    prisma.productionRecord.findMany({
      where: recordWhere,
      select: {
        machineId: true,
        badQty: true,
        shiftId: true,
        machine: { select: { id: true, code: true, name: true, machineCategory: true, subcategory: true } },
      },
    }),
    prisma.productionDefect.findMany({
      where: { productionRecord: recordWhere },
      include: { defectCategory: true, productionRecord: { include: { machine: true, shift: true } } },
    }),
  ]);
  const byCategory = new Map<string, { code: string; name: string; quantity: number }>();
  const byMachine = new Map<string, { machineId: string; code: string; name: string; machineCategory: string; subcategory: string | null; badCards: number; classifiedCards: number }>();
  const byShift = new Map<string, { code: string; quantity: number }>();
  let totalBadCards = 0;
  let totalClassifiedCards = 0;
  for (const record of records) {
    totalBadCards += record.badQty;
    const machine = byMachine.get(record.machineId) ?? {
      machineId: record.machine.id,
      code: record.machine.code,
      name: record.machine.name,
      machineCategory: record.machine.machineCategory,
      subcategory: record.machine.subcategory,
      badCards: 0,
      classifiedCards: 0,
    };
    machine.badCards += record.badQty;
    byMachine.set(record.machineId, machine);
  }
  for (const d of defects) {
    totalClassifiedCards += d.quantity;
    const cat = byCategory.get(d.defectCategoryId) ?? { code: d.defectCategory.code, name: d.defectCategory.name, quantity: 0 };
    cat.quantity += d.quantity;
    byCategory.set(d.defectCategoryId, cat);

    const m = byMachine.get(d.productionRecord.machineId) ?? { machineId: d.productionRecord.machineId, code: d.productionRecord.machine.code, name: d.productionRecord.machine.name, machineCategory: d.productionRecord.machine.machineCategory, subcategory: d.productionRecord.machine.subcategory, badCards: 0, classifiedCards: 0 };
    m.classifiedCards += d.quantity;
    byMachine.set(d.productionRecord.machineId, m);

    const sh = byShift.get(d.productionRecord.shiftId) ?? { code: d.productionRecord.shift.code, quantity: 0 };
    sh.quantity += d.quantity;
    byShift.set(d.productionRecord.shiftId, sh);
  }
  return {
    from,
    to,
    total: totalBadCards,
    totalBadCards,
    totalClassifiedCards,
    unclassifiedBadCards: Math.max(0, totalBadCards - totalClassifiedCards),
    byCategory: Array.from(byCategory.values()).sort((a, b) => b.quantity - a.quantity),
    byMachine: Array.from(byMachine.values()).map((machine) => ({
      ...machine,
      unclassifiedBadCards: Math.max(0, machine.badCards - machine.classifiedCards),
    })).sort((a, b) => b.badCards - a.badCards),
    byShift: Array.from(byShift.values()),
  };
}

export async function downtimeSummary(from: string, to: string, machineId?: string, machineCategory?: string) {
  const typedMachineIds = machineCategory
    ? (await prisma.machine.findMany({ where: { machineCategory: machineCategory as any }, select: { id: true } })).map((machine) => machine.id)
    : undefined;
  const selectedMachineIds = typedMachineIds
    ? typedMachineIds.filter((id) => !machineId || id === machineId)
    : machineId ? [machineId] : undefined;
  const where: any = {
    productionDate: { gte: new Date(from), lte: new Date(to) },
  };
  if (selectedMachineIds) where.machineId = { in: selectedMachineIds };
  const items = await prisma.machineDowntime.findMany({
    where,
    include: { machine: true, shift: true },
  });
  const byMachine = new Map<string, { machineId: string; code: string; name: string; machineCategory: string; subcategory: string | null; minutes: number; count: number }>();
  const byShift = new Map<string, { code: string; minutes: number; count: number }>();
  const byReason = new Map<string, { reason: string; minutes: number; count: number }>();
  let totalMinutes = 0;
  for (const d of items) {
    totalMinutes += d.durationMinutes;
    const m = byMachine.get(d.machineId) ?? { machineId: d.machineId, code: d.machine.code, name: d.machine.name, machineCategory: d.machine.machineCategory, subcategory: d.machine.subcategory, minutes: 0, count: 0 };
    m.minutes += d.durationMinutes; m.count++;
    byMachine.set(d.machineId, m);
    const sh = byShift.get(d.shiftId) ?? { code: d.shift.code, minutes: 0, count: 0 };
    sh.minutes += d.durationMinutes; sh.count++;
    byShift.set(d.shiftId, sh);
    const r = byReason.get(d.reason) ?? { reason: d.reason, minutes: 0, count: 0 };
    r.minutes += d.durationMinutes; r.count++;
    byReason.set(d.reason, r);
  }
  return {
    from,
    to,
    totalMinutes,
    count: items.length,
    byMachine: Array.from(byMachine.values()),
    byShift: Array.from(byShift.values()),
    byReason: Array.from(byReason.values()),
  };
}

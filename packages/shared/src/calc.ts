// packages/shared/src/calc.ts
// Pure calculation helpers shared by server and (optionally) client.

export function totalProcessed(good: number, bad: number): number {
  return good + bad;
}

export function defectRate(bad: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((bad / total) * 10000) / 100; // 2 decimals
}

export function defectReconciliationOk(defects: { quantity: number }[], badQty: number): boolean {
  const sum = defects.reduce((a, d) => a + d.quantity, 0);
  return sum === badQty;
}

// Week boundaries: Monday..Sunday for a given date (ISO date string YYYY-MM-DD).
export function weekRange(dateStr: string): { from: string; to: string } {
  const d = new Date(dateStr + "T00:00:00Z");
  const day = d.getUTCDay(); // 0 Sun..6 Sat
  const diffToMonday = (day + 6) % 7; // days back to Monday
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - diffToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { from: monday.toISOString().slice(0, 10), to: sunday.toISOString().slice(0, 10) };
}

export function monthRange(dateStr: string): { from: string; to: string } {
  const parts = dateStr.split("-").map(Number);
  const y = parts[0] ?? 0;
  const m = parts[1] ?? 1;
  const first = new Date(Date.UTC(y, m - 1, 1));
  const last = new Date(Date.UTC(y, m, 0));
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

// Night shift date attribution helper (server uses configured TZ; this is a pure fallback using UTC).
// Given a shift window and a timestamp, return the production date (YYYY-MM-DD) of the shift start.
export function shiftProductionDate(
  shiftStartHHmm: string,
  shiftEndHHmm: string,
  crossesMidnight: boolean,
  now: Date,
): string {
  // Returns date string in UTC for the shift's production date.
  if (!crossesMidnight) return now.toISOString().slice(0, 10);
  // crosses midnight: if current time is before end time (early morning), attribute to previous day
  const [sh, sm] = shiftStartHHmm.split(":").map(Number);
  const [eh, em] = shiftEndHHmm.split(":").map(Number);
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const endMin = (eh ?? 0) * 60 + (em ?? 0);
  if (nowMin < endMin) {
    const prev = new Date(now);
    prev.setUTCDate(prev.getUTCDate() - 1);
    return prev.toISOString().slice(0, 10);
  }
  return now.toISOString().slice(0, 10);
}

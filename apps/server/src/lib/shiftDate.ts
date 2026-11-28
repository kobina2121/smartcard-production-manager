// apps/server/src/lib/shiftDate.ts
// Timezone-aware shift production-date attribution.

// Timezone-aware shift production-date attribution using Intl (no extra deps).

export function nowInTz(timezone: string): Date {
  // Returns a Date whose UTC fields represent wall-clock time in tz.
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const iso = `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}Z`;
  return new Date(iso);
}

export function dateOnlyInTz(timezone: string, d: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(d); // YYYY-MM-DD in en-CA
}

export function suggestProductionDate(
  timezone: string,
  shift: { startTime: string; endTime: string; crossesMidnight: boolean },
  now: Date = new Date(),
): string {
  // If shift crosses midnight and current wall time is before end time, attribute to previous day.
  if (!shift.crossesMidnight) return dateOnlyInTz(timezone, now);
  const wall = nowInTz(timezone);
  const [eh, em] = shift.endTime.split(":").map(Number);
  const endMin = (eh ?? 0) * 60 + (em ?? 0);
  const nowMin = wall.getUTCHours() * 60 + wall.getUTCMinutes();
  if (nowMin < endMin) {
    const prev = new Date(wall);
    prev.setUTCDate(prev.getUTCDate() - 1);
    return prev.toISOString().slice(0, 10);
  }
  return dateOnlyInTz(timezone, now);
}

// apps/server/tests/calc.test.ts
import { describe, it, expect } from "vitest";
import { totalProcessed, defectRate, weekRange, monthRange, defectReconciliationOk } from "@scpm/shared";

describe("production calculations", () => {
  it("total processed = good + bad", () => {
    expect(totalProcessed(1000, 20)).toBe(1020);
  });
  it("defect rate 2 decimals", () => {
    expect(defectRate(20, 1020)).toBe(1.96);
    expect(defectRate(0, 0)).toBe(0);
  });
  it("defect reconciliation", () => {
    expect(defectReconciliationOk([{ quantity: 10 }, { quantity: 10 }], 20)).toBe(true);
    expect(defectReconciliationOk([{ quantity: 5 }], 20)).toBe(false);
  });
  it("week range Monday-Sunday", () => {
    // 2026-11-27 is Friday
    const r = weekRange("2026-11-27");
    expect(r.from).toBe("2026-11-23");
    expect(r.to).toBe("2026-11-29");
  });
  it("month range", () => {
    const r = monthRange("2026-11-15");
    expect(r.from).toBe("2026-11-01");
    expect(r.to).toBe("2026-11-30");
  });
});

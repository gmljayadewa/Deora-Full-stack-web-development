import { describe, expect, it } from "vitest";
import { colomboDayKey, lastSevenColomboDays, paymentSeries } from "./admin-dashboard";

describe("Admin dashboard payment metrics", () => {
  it("uses Sri Lankan calendar dates across UTC midnight boundaries", () => {
    expect(colomboDayKey(new Date("2026-12-17T18:29:59.999Z"))).toBe("2026-12-17");
    expect(colomboDayKey(new Date("2026-12-17T18:30:00.000Z"))).toBe("2026-12-18");
    const range = lastSevenColomboDays(new Date("2026-12-18T02:00:00Z"));
    expect(range.start.toISOString()).toBe("2026-12-11T18:30:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-18T18:30:00.000Z");
    expect(range.days.map((day) => day.key)).toEqual([
      "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15",
      "2026-12-16", "2026-12-17", "2026-12-18",
    ]);
  });

  it("fills empty days and sums eligible payments in integer cents", () => {
    const range = lastSevenColomboDays(new Date("2026-12-18T02:00:00Z"));
    const payments = [
      { paidAt: new Date("2026-12-11T18:30:00.000Z"), amount: "12.35" },
      { paidAt: new Date("2026-12-18T01:00:00Z"), amount: "0.10" },
      { paidAt: new Date("2026-12-18T02:00:00Z"), amount: "0.20" },
      { paidAt: new Date("2026-12-11T18:29:59.999Z"), amount: "999" },
      { paidAt: new Date("2026-12-18T18:30:00.000Z"), amount: "999" },
      { paidAt: null, amount: "500" },
    ];
    expect(paymentSeries(range, payments).map(({ amount }) => amount)).toEqual([12.35, 0, 0, 0, 0, 0, 0.30]);
  });
});

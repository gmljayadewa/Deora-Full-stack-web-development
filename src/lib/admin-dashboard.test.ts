import { describe, expect, it } from "vitest";
import { colomboDayKey, lastSevenColomboDays, paymentChartScale, paymentSeries } from "./admin-dashboard";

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

describe("Payment chart scale", () => {
  it("rounds the peak up to a readable LKR scale", () => {
    expect(paymentChartScale([0, 0, 4330])).toEqual({
      max: 5000,
      ticks: [5000, 4000, 3000, 2000, 1000, 0],
    });
  });

  it("keeps a positive scale when there are no payments", () => {
    expect(paymentChartScale([0, 0, 0])).toEqual({
      max: 1000,
      ticks: [1000, 800, 600, 400, 200, 0],
    });
  });

  it("contains small and large payment amounts without clipping", () => {
    for (const amount of [0.01, 1, 12.35, 12501, 1000000]) {
      const { max, ticks } = paymentChartScale([0, amount]);
      expect(max).toBeGreaterThanOrEqual(amount);
      expect(ticks).toHaveLength(6);
      expect(ticks[0]).toBe(max);
      expect(ticks[5]).toBe(0);
    }
  });
});

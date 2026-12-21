const DAY_MS = 86_400_000;
// Sri Lanka uses UTC+05:30 year-round.
const COLOMBO_OFFSET_MS = 19_800_000;

export function colomboDayKey(value: Date): string {
  return new Date(value.getTime() + COLOMBO_OFFSET_MS).toISOString().slice(0, 10);
}

export function lastSevenColomboDays(now: Date) {
  const today = new Date(now.getTime() + COLOMBO_OFFSET_MS);
  const midnight = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - COLOMBO_OFFSET_MS;
  const start = new Date(midnight - 6 * DAY_MS);
  const end = new Date(midnight + DAY_MS);
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start.getTime() + i * DAY_MS);
    return {
      key: colomboDayKey(date),
      label: new Intl.DateTimeFormat("en-LK", {
        weekday: "short",
        timeZone: "Asia/Colombo",
      }).format(date),
    };
  });
  return { start, end, days };
}

export function paymentSeries(
  window: ReturnType<typeof lastSevenColomboDays>,
  payments: { paidAt: Date | null; amount: string | number }[],
) {
  // Sum integer cents to avoid floating-point addition drift.
  const totals = new Map(window.days.map(({ key }) => [key, 0]));
  for (const payment of payments) {
    if (!payment.paidAt) continue;
    const key = colomboDayKey(payment.paidAt);
    if (!totals.has(key)) continue;
    totals.set(key, (totals.get(key) ?? 0) + Math.round(Number(payment.amount) * 100));
  }
  return window.days.map((day) => ({ ...day, amount: (totals.get(day.key) ?? 0) / 100 }));
}

// Use five equal, rounded intervals so daily bars share a readable LKR scale.
export function paymentChartScale(amounts: readonly number[]) {
  const intervals = 5;
  const peak = Math.max(0, ...amounts);
  const target = peak === 0 ? 200 : Math.max(1, peak / intervals);
  const magnitude = 10 ** Math.floor(Math.log10(target));
  const multiplier = [1, 2, 2.5, 5, 10].find((value) => value * magnitude >= target) ?? 10;
  const step = multiplier * magnitude;
  const max = step * intervals;
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => max - i * step);
  return { max, ticks };
}

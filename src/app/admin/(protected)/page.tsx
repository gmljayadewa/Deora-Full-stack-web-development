import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Clock, Layers, ArrowRight, Wallet, AlertTriangle, ChevronRight } from "lucide-react";
import AdminStatCard from "@/components/AdminStatCard";
import { prisma } from "@/lib/prisma";
import { requireAdminPage } from "@/lib/require-admin-page";
import { LOW_STOCK_THRESHOLD } from "@/lib/stock-policy";
import { lastSevenColomboDays, paymentChartScale, paymentSeries } from "@/lib/admin-dashboard";

export const dynamic = "force-dynamic";

const money = (value: number | string) =>
  new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(Number(value));

const compactAmount = (value: number) => new Intl.NumberFormat("en-LK", { notation: "compact", maximumFractionDigits: 1 }).format(value);

const date = (value: Date) =>
  new Intl.DateTimeFormat("en-LK", {
    timeZone: "Asia/Colombo", day: "numeric", month: "short", year: "numeric",
  }).format(value);

const statusColors: Record<string, string> = {
  PENDING: "bg-[#FFF0D3] text-[#80540F]",
  CONFIRMED: "bg-[#E1F1E6] text-[#20583B]",
  PROCESSING: "bg-[#E8EDFA] text-[#3455A4]",
  SHIPPED: "bg-[#E8EDFA] text-[#3455A4]",
  DELIVERED: "bg-[#E1F1E6] text-[#20583B]",
  CANCELLED: "bg-[#FBE6E4] text-[#9A332C]",
  DELIVERY_FAILED: "bg-[#FBE6E4] text-[#9A332C]",
  RETURNING: "bg-[#FFF0D3] text-[#80540F]",
  RETURNED: "bg-gray-100 text-gray-700",
  PAID: "bg-[#E1F1E6] text-[#20583B]",
  FAILED: "bg-[#FBE6E4] text-[#9A332C]",
  REFUNDED: "bg-gray-100 text-gray-700",
};

function Status({ value }: { value: string }) {
  return (
    <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap " + (statusColors[value] ?? "bg-gray-100 text-gray-700")}>
      {value.replaceAll("_", " ").toLowerCase().replace(/^\w/, (char) => char.toUpperCase())}
    </span>
  );
}

const alertWhere: Prisma.ProductWhereInput = {
  isActive: true,
  OR: [
    { inventory: { is: null } },
    { inventory: { is: { quantity: { lt: LOW_STOCK_THRESHOLD } } } },
  ],
};

const panel = "min-w-0 rounded-xl border border-[#E0E7E1] bg-white shadow-[0_2px_8px_rgba(23,60,49,0.035)]";

export default async function AdminDashboardPage() {
  // Layout checks are not the sole boundary; data reads also require an admin.
  await requireAdminPage();
  const now = new Date();
  const week = lastSevenColomboDays(now);

  const [
    totalOrders, pendingOrders, activeProducts, paidPayments,
    stockAlertCount, stockAlerts, recentOrders, weekPayments, pendingSlips,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.payment.aggregate({ where: { status: "PAID" }, _sum: { amount: true } }),
    prisma.product.count({ where: alertWhere }),
    prisma.product.findMany({
      where: alertWhere,
      select: { id: true, sku: true, name: true, inventory: { select: { quantity: true } } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 6,
    }),
    prisma.order.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 6,
      select: {
        id: true, createdAt: true, totalAmount: true, status: true,
        payment: { select: { status: true } },
      },
    }),
    prisma.payment.findMany({
      where: { status: "PAID", paidAt: { gte: week.start, lt: week.end } },
      select: { paidAt: true, amount: true },
    }),
    prisma.bankSlip.count({ where: { status: "PENDING", order: { status: "PENDING" } } }),
  ]);

  const trend = paymentSeries(week, weekPayments.map(({ paidAt, amount }) => ({ paidAt, amount: amount.toFixed(2) })));
  const weekTotal = trend.reduce((sum, day) => sum + Math.round(day.amount * 100), 0) / 100;
  const { max: chartMax, ticks: chartTicks } = paymentChartScale(trend.map(({ amount }) => amount));
  const cards = [
    { label: "Payments received", value: money(paidPayments._sum.amount?.toFixed(2) ?? "0"), tone: 0 },
    { label: "Total orders", value: totalOrders.toLocaleString("en-LK"), tone: 6 },
    { label: "Pending orders", value: pendingOrders.toLocaleString("en-LK"), tone: 2 },
    { label: "Active products", value: activeProducts.toLocaleString("en-LK"), tone: 1 },
  ];

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-7 lg:px-9 lg:py-9">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#173C31] sm:text-3xl">Dashboard overview</h1>
          <p className="mt-1.5 text-sm text-[#5D7063]">Orders, payments and stock at a glance</p>
        </div>
        <p className="rounded-lg border border-[#DDE7DF] bg-white px-3 py-2 text-sm font-medium text-[#52665A]">{date(now)} · Sri Lanka</p>
      </div>

      <section aria-label="Key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, tone }) => (
          <AdminStatCard key={label} title={label} value={value} tone={tone} />
        ))}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className={panel + " p-5 sm:p-6"} aria-labelledby="payments-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="payments-title" className="font-semibold text-[#173C31]">Payments received</h2>
              <p className="mt-1 text-xs text-[#64766B]">Last seven calendar days · LKR</p>
            </div>
            <p className="text-xl font-bold tabular-nums text-[#20583B]">{money(weekTotal)}</p>
          </div>
          <div className="mt-7 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 sm:gap-x-3" aria-label="Daily paid amounts">
            <div className="relative h-36 min-w-8 sm:h-44" aria-hidden="true">
              {chartTicks.map((tick) => (
                <span
                  key={tick}
                  className="absolute right-0 -translate-y-1/2 whitespace-nowrap text-[10px] font-medium tabular-nums text-[#64766B] sm:text-xs"
                  style={{ top: (1 - tick / chartMax) * 100 + "%" }}
                >
                  {compactAmount(tick)}
                </span>
              ))}
            </div>
            <div className="relative min-w-0">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-36 sm:h-44" aria-hidden="true">
                {chartTicks.map((tick) => (
                  <div
                    key={tick}
                    className={"absolute inset-x-0 border-t " + (tick === 0 ? "border-[#B6C9BC]" : "border-dashed border-[#DDE7DF]")}
                    style={{ top: (1 - tick / chartMax) * 100 + "%" }}
                  />
                ))}
              </div>
              <div className="relative grid grid-cols-7 gap-1 sm:gap-3">
                {trend.map((day, i) => (
                  <div key={day.key} className="flex min-w-0 flex-col items-center gap-2">
                    <div className="flex h-36 w-full items-end justify-center sm:h-44" title={day.key + ": " + money(day.amount)}>
                      <div
                        aria-hidden="true"
                        className={"w-3/5 max-w-[52px] rounded-t-md " + (i === 6 ? "bg-[#20583B]" : "bg-[#90B89E]")}
                        style={{ height: (day.amount / chartMax * 100) + "%" }}
                      />
                    </div>
                    <span className="text-[10px] font-semibold tabular-nums text-[#20583B] sm:text-xs" aria-hidden="true">{compactAmount(day.amount)}</span>
                    <span className="text-[10px] font-medium text-[#52665A] sm:text-xs">{day.label}</span>
                    <span className="sr-only">{day.key}: {money(day.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-[#64766B]">Includes payments currently marked PAID, including today so far. Refunded records are excluded.</p>
        </section>

        <section className={panel + " p-5 sm:p-6"} aria-labelledby="attention-title">
          <h2 id="attention-title" className="font-semibold text-[#173C31]">Needs attention</h2>
          <div className="mt-4 space-y-3">
            {[
              { label: "Pending orders", count: pendingOrders, href: "/admin/orders", icon: Clock, detail: "Awaiting confirmation", tone: "bg-[#FFF0D3] text-[#80540F]" },
              { label: "Bank slip reviews", count: pendingSlips, href: "/admin/orders", icon: Wallet, detail: "Pending verification", tone: "bg-[#E8EDFA] text-[#3455A4]" },
              { label: "Stock alerts", count: stockAlertCount, href: "/admin/inventory", icon: AlertTriangle, detail: "Low, zero or missing stock", tone: "bg-[#FBE6E4] text-[#9A332C]" },
            ].map(({ label, count, href, icon: Icon, detail, tone }) => (
              <Link key={label} href={href} prefetch={false} className="flex items-center gap-3 rounded-lg border border-[#E0E7E1] p-3 transition hover:bg-[#F5F8F5]">
                <span className={"flex h-10 w-10 shrink-0 items-center justify-center rounded-lg " + tone}><Icon size={19} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#263D30]">{label}</span><span className="block text-xs text-[#64766B]">{detail}</span></span>
                <span className="text-lg font-bold tabular-nums">{count}</span>
                <ChevronRight size={16} className="shrink-0 text-[#829489]" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className={panel + " overflow-hidden"} aria-labelledby="recent-title">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
            <div><h2 id="recent-title" className="font-semibold text-[#173C31]">Recent orders</h2><p className="mt-1 text-xs text-[#64766B]">Latest six orders</p></div>
            <Link href="/admin/orders" prefetch={false} className="inline-flex items-center gap-1 text-sm font-semibold text-[#286342] hover:underline">View orders <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
          {recentOrders.length === 0 ? <p className="border-t border-[#E0E7E1] px-6 py-10 text-center text-sm text-[#64766B]">No orders yet.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[530px] text-left text-sm">
                <thead className="border-y border-[#E0E7E1] bg-[#F5F8F5] text-xs font-semibold text-[#52665A]">
                  <tr><th scope="col" className="px-5 py-3">Order</th><th scope="col" className="px-3 py-3">Status</th><th scope="col" className="px-3 py-3">Payment</th><th scope="col" className="px-5 py-3 text-right">Total</th></tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFEA]">
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAFCFA]">
                      <td className="px-5 py-4"><p className="font-semibold text-[#173C31]">#{order.id.slice(-8).toUpperCase()}</p><p className="mt-1 text-xs text-[#64766B]">{date(order.createdAt)}</p></td>
                      <td className="px-3 py-4"><Status value={order.status} /></td>
                      <td className="px-3 py-4">{order.payment ? <Status value={order.payment.status} /> : <span className="text-xs text-gray-500">Not recorded</span>}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums">{money(order.totalAmount.toFixed(2))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={panel + " p-5 sm:p-6"} aria-labelledby="stock-title">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><h2 id="stock-title" className="font-semibold text-[#173C31]">Stock alerts</h2><p className="mt-1 text-xs text-[#64766B]">Active products below {LOW_STOCK_THRESHOLD} units or missing stock</p></div>
            <Link href="/admin/inventory" prefetch={false} className="inline-flex items-center gap-1 text-sm font-semibold text-[#286342] hover:underline">View inventory <ArrowRight size={15} aria-hidden="true" /></Link>
          </div>
          <div className="mt-3 divide-y divide-[#E9EFEA]">
            {stockAlerts.length === 0 ? <p className="rounded-lg bg-[#F1F7F2] p-4 text-sm text-[#286342]">All active products have sufficient recorded stock.</p> : stockAlerts.map((product) => (
              <div key={product.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EFF4F0] text-[#437353]"><Layers size={18} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{product.name}</p>{product.sku && <p className="mt-0.5 text-xs text-[#64766B]">{product.sku}</p>}</div>
                <span className={"shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold " + (!product.inventory || product.inventory.quantity === 0 ? "bg-[#FBE6E4] text-[#9A332C]" : "bg-[#FFF0D3] text-[#80540F]")}>
                  {!product.inventory ? "Missing" : product.inventory.quantity === 0 ? "Out of stock" : product.inventory.quantity + " left"}
                </span>
              </div>
            ))}
          </div>
          {stockAlertCount > stockAlerts.length && <p className="mt-3 text-xs text-[#64766B]">Showing {stockAlerts.length} of {stockAlertCount} active product alerts, sorted by name.</p>}
        </section>
      </div>
    </main>
  );
}

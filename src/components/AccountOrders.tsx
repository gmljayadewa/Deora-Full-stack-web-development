import { shippingMethodLabel } from "@/lib/shipping-policy";
import { safeTrackingUrl } from "@/lib/courier-tracking";
import Image from "next/image";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { BANK_DETAILS } from "@/lib/bank";
import CustomerSlipUpload from "@/components/CustomerSlipUpload";
import OpenProductReviewForm from "@/components/OpenProductReviewForm";
import { bankPaymentState } from "@/lib/account-order-state";

export type AccountOrderParams = {
  tab?: string;
  view?: string;
  order?: string;
  status?: string;
  q?: string;
  period?: string;
  page?: string;
};
const include = {
  items: { include: { product: { select: { name: true, image: true } } } },
  payment: { select: { method: true, status: true } },
  bankSlip: { select: { status: true, reason: true } },
} satisfies Prisma.OrderInclude;
type Order = Prisma.OrderGetPayload<{ include: typeof include }>;
const card = "rounded-lg border border-gray-200 bg-white p-4 sm:p-5";
const btn =
  "inline-flex w-fit max-w-full min-h-11 sm:min-h-9 items-center justify-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-[#194832] hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-[#285B40]";
const primary =
  "inline-flex w-fit max-w-full min-h-11 sm:min-h-9 items-center justify-center rounded-md bg-[#194832] px-3 py-2 text-sm font-medium text-white hover:bg-[#285B40] focus-visible:ring-2 focus-visible:ring-[#285B40]";
const label = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const money = (n: { toString(): string }) =>
  "Rs. " +
  Number(n.toString()).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const date = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const reference = (o: Order) => o.id.slice(-8).toUpperCase();
const progress = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
] as const;
const groups = [
  ["all", "All orders"],
  ["action", "Payment action required"],
  ["progress", "In progress"],
  ["delivered", "Delivered"],
  ["cancelled", "Cancelled"],
  ["other", "Returns / Issues"],
] as const;
const actionWhere: Prisma.OrderWhereInput = {
  status: "PENDING",
  payment: {
    is: { method: "BANK_TRANSFER", status: { in: ["PENDING", "FAILED"] } },
  },
  OR: [
    { bankSlip: { is: null } },
    { bankSlip: { is: { status: "REJECTED" } } },
  ],
};
function badge(s: string) {
  return (
    <span className="inline-flex rounded-md bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">
      {s}
    </span>
  );
}
function productImage(src: string | null, name: string) {
  return src &&
    ((src.startsWith("/") && !src.startsWith("//")) ||
      src.startsWith("https://")) ? (
    <Image
      src={src}
      alt={name}
      width={64}
      height={64}
      unoptimized
      className="size-16 shrink-0 rounded-md bg-white object-contain"
    />
  ) : (
    <div className="grid size-16 shrink-0 place-items-center rounded-md bg-gray-100 text-xs text-gray-600">
      DEORA
    </div>
  );
}
function orderState(o: Order) {
  return bankPaymentState(
    o.status,
    o.payment?.method,
    o.payment?.status,
    o.bankSlip?.status,
  );
}
function itemRow(i: Order["items"][number]) {
  return (
    <div className="flex items-center gap-3">
      {productImage(i.product.image, i.product.name)}
      <div className="min-w-0 flex-1">
        <p className="break-words font-medium text-gray-800">
          {i.product.name}
        </p>
        <p className="text-sm text-gray-600">Qty: {i.quantity}</p>
      </div>
      <p className="shrink-0 text-sm font-medium text-gray-700">
        {money(i.price.mul(i.quantity))}
      </p>
    </div>
  );
}
function field(name: string, value: string) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-gray-600">{name}</dt>
      <dd className="mt-1 whitespace-pre-line break-words text-sm font-medium text-gray-800">
        {value}
      </dd>
    </div>
  );
}
export default async function AccountOrders({
  userId,
  params,
  reviewed,
}: {
  userId: string;
  params: AccountOrderParams;
  reviewed: Map<string, string>;
}) {
  // eslint-disable-next-line react-hooks/purity -- Server-side order filtering requires the current request time.
  const orderFilterNowMs = Date.now();
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  const status = groups.some(([id]) => id === params.status)
    ? params.status!
    : "all";
  const period =
    params.period === "24" || params.period === "30" || params.period === "60"
      ? params.period
      : "all";
  const view =
    params.view === "placed" || params.view === "details"
      ? params.view
      : "history";
  const orderId =
    typeof params.order === "string" ? params.order.slice(0, 200) : "";
  const page = Math.min(
    10000,
    Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1),
  );
  const pageSize = 8;
  const own = { userId };
  const filters: Prisma.OrderWhereInput[] = [];
  if (q) {
    const token = q.replace(/^#/, "");
    filters.push({
      OR: [
        { id: { contains: token, mode: "insensitive" } },
        {
          items: {
            some: { product: { name: { contains: q, mode: "insensitive" } } },
          },
        },
      ],
    });
  }
  if (period === "24")
    filters.push({
      createdAt: {
        gte: new Date(orderFilterNowMs - 24 * 60 * 60 * 1000),
      },
    });

  if (period === "30")
    filters.push({
      createdAt: {
        gte: new Date(orderFilterNowMs - 30 * 86400000),
      },
    });

  if (period === "60")
    filters.push({
      createdAt: {
        gte: new Date(orderFilterNowMs - 60 * 86400000),
      },
    });

  if (status === "action") filters.push(actionWhere);
  if (status === "progress")
    filters.push({
      status: { in: ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"] },
    });
  if (status === "delivered") filters.push({ status: "DELIVERED" });
  if (status === "cancelled") filters.push({ status: "CANCELLED" });
  if (status === "other")
    filters.push({
      status: { in: ["DELIVERY_FAILED", "RETURNING", "RETURNED"] },
    });
  const where: Prisma.OrderWhereInput = { ...own, AND: filters };
  const href = (nextView: string, id?: string, nextPage = page) => {
    const p = new URLSearchParams({
      tab: "orders",
      view: nextView,
      status,
      period,
    });
    if (q) p.set("q", q);
    if (id) p.set("order", id);
    if (nextPage > 1) p.set("page", String(nextPage));
    return "/account?" + p.toString();
  };
  const order =
    view === "history"
      ? null
      : orderId
        ? await prisma.order.findFirst({
            where: { ...own, id: orderId },
            include,
          })
        : view === "placed"
          ? await prisma.order.findFirst({
              where: own,
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
              include,
            })
          : null;
  const count = view === "history" ? await prisma.order.count({ where }) : 0;
  const maxPage = Math.max(1, Math.ceil(count / pageSize));
  const activePage = Math.min(page, maxPage);
  const orders =
    view === "history"
      ? await prisma.order.findMany({
          where,
          include,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          skip: (activePage - 1) * pageSize,
          take: pageSize,
        })
      : [];
  const pending =
    view === "history"
      ? await prisma.order.count({ where: { ...own, AND: [actionWhere] } })
      : 0;
  const state = order ? orderState(order) : null;
  const trackingLink = safeTrackingUrl(order?.trackingUrl);
  return (
    <section className="space-y-3">
      {view === "history" ? (
        <>
          <h2 className="text-xl font-semibold text-[#194832]">
            Order History
          </h2>
          {pending > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-100 bg-amber-50 px-3 py-2">
              <div>
                <p className="font-semibold">Payment action required</p>
                <p className="text-sm text-gray-600">
                  {pending} {pending === 1 ? "order needs" : "orders need"} your
                  attention.
                </p>
              </div>
              <Link className={btn} href="/account?tab=orders&status=action">
                View Orders
              </Link>
            </div>
          )}
          <form
            action="/account"
            method="get"
            className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
          >
            <input type="hidden" name="tab" value="orders" />
            <label className="col-span-2 text-xs text-gray-600 sm:col-span-3">
              Search orders
              <input
                name="q"
                defaultValue={q}
                maxLength={120}
                placeholder="Product or order number"
                className="mt-1 block min-h-11 w-full rounded-md border border-gray-300 bg-white px-3 text-sm"
              />
            </label>
            <label className="text-xs text-gray-600">
              Orders from
              <select
                name="period"
                defaultValue={period}
                className="mt-1 block min-h-11 w-full rounded-md border border-gray-300 bg-white px-2 text-sm"
              >
                <option value="all">All time</option>
                <option value="24">Last 24 hours</option>
                <option value="30">Last 30 days</option>
                <option value="60">Last 60 days</option>
              </select>
            </label>
            <label className="text-xs text-gray-600">
              Status
              <select
                name="status"
                defaultValue={status}
                className="mt-1 block min-h-11 w-full rounded-md border border-gray-300 bg-white px-2 text-sm"
              >
                {groups.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={btn + " col-span-2 sm:col-span-1"}>
              Search
            </button>
          </form>
          <p className="text-sm text-gray-600">
            {count} {count === 1 ? "order" : "orders"} found{" "}
            {count > 0 && `· Page ${activePage} of ${maxPage}`}
          </p>
          {!orders.length && (
            <div className={card}>
              <p>No matching orders.</p>
              <Link
                href="/account?tab=orders"
                className="mt-3 inline-block text-sm underline"
              >
                Clear filters
              </Link>{" "}
              ·{" "}
              <Link href="/shop" className="text-sm underline">
                Browse products
              </Link>
            </div>
          )}
          {orders.map((o) => {
            const s = orderState(o);
            const first = o.items[0];
            const statusClass =
              o.status === "DELIVERED"
                ? "bg-green-50 text-green-800"
                : o.status === "CANCELLED"
                  ? "bg-gray-100 text-gray-600"
                  : "bg-gray-100 text-gray-700";
            return (
              <article
                key={o.id}
                className="space-y-2 rounded-lg border border-gray-200 bg-white px-3 py-3 sm:px-4"
              >
                <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h3 className="text-sm font-semibold text-[#194832]">
                      Order #{reference(o)}
                    </h3>
                    <p className="text-xs text-gray-600">{date(o.createdAt)}</p>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${statusClass}`}
                  >
                    {label(o.status)}
                  </span>
                </header>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-gray-100 pt-2">
                  {first ? (
                    <div className="flex min-w-0 flex-[1_1_180px] items-center gap-2">
                      <div className="size-12 shrink-0 overflow-hidden rounded-md bg-gray-50">
                        {first.product.image &&
                        ((first.product.image.startsWith("/") &&
                          !first.product.image.startsWith("//")) ||
                          first.product.image.startsWith("https://")) ? (
                          <Image
                            src={first.product.image}
                            alt={first.product.name}
                            width={48}
                            height={48}
                            unoptimized
                            className="size-12 object-contain"
                          />
                        ) : (
                          <div className="grid size-12 place-items-center text-[10px] text-gray-600">
                            DEORA
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-2 break-words text-sm font-medium text-gray-800">
                          {first.product.name}
                        </p>
                        <p className="text-xs text-gray-600">
                          Qty: {first.quantity}
                          {o.items.length > 1
                            ? ` · +${o.items.length - 1} more ${o.items.length === 2 ? "item" : "items"}`
                            : ""}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="flex-1 text-sm text-gray-600">Order items</p>
                  )}
                  <div className="min-w-0 space-y-0.5 text-sm">
                    <p className="font-semibold text-gray-800">
                      {money(o.totalAmount)}
                    </p>
                    <p className="text-xs text-gray-600">
                      {label(o.payment?.method ?? "Unknown")}
                    </p>
                    {s && (
                      <p
                        className={`text-xs ${s.canUpload ? "font-medium text-amber-800" : "text-gray-600"}`}
                      >
                        {s.label}
                      </p>
                    )}
                  </div>
                  <div className="ml-auto flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
                    {s?.canUpload && (
                      <Link
                        href={href("details", o.id) + "#payment-slip"}
                        className={primary}
                      >
                        {s.kind === "rejected"
                          ? "Re-upload Slip"
                          : "Upload Slip"}
                      </Link>
                    )}
                    <Link href={href("details", o.id)} className={btn}>
                      Order Details →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
          {maxPage > 1 && (
            <nav
              aria-label="Order history pages"
              className="flex items-center justify-between gap-2"
            >
              {activePage > 1 ? (
                <Link
                  className={btn}
                  href={href("history", undefined, activePage - 1)}
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-gray-600">
                Page {activePage} of {maxPage}
              </span>
              {activePage < maxPage ? (
                <Link
                  className={btn}
                  href={href("history", undefined, activePage + 1)}
                >
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      ) : !order ? (
        <div className={card}>
          <h2 className="font-semibold">Select an order</h2>
          <p className="my-2 text-sm text-gray-600">
            Choose one of your orders from Order History.
          </p>
          <Link href={href("history")} className={btn}>
            Order History
          </Link>
        </div>
      ) : (
        <>
          <Link
            href={href("history")}
            className="inline-flex min-h-10 items-center text-sm text-[#194832] underline"
          >
            ← Back to Order History
          </Link>
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-semibold text-[#194832]">
                {view === "placed"
                  ? "Order placed"
                  : "Order #" + reference(order)}
              </h2>
              <p className="text-sm text-gray-600">
                {view === "placed" ? "Order #" + reference(order) + " · " : ""}
                {date(order.createdAt)}
              </p>
            </div>
            {badge(label(order.status))}
          </header>
          {view === "placed" && (
            <div className={`${card} space-y-3`}>
              <p className="text-sm">
                Your order was recorded. See its current status above.
              </p>
              <dl className="grid gap-3 sm:grid-cols-2">
                {field(
                  "Payment method",
                  label(order.payment?.method ?? "Unknown"),
                )}
                {field("Order total", money(order.totalAmount))}
              </dl>
              <div className="flex flex-wrap justify-end gap-2">
                <Link
                  href={
                    href("details", order.id) +
                    (state?.canUpload ? "#payment-slip" : "")
                  }
                  className={state?.canUpload ? primary : btn}
                >
                  {state?.canUpload ? "Upload Slip" : "Order Details"}
                </Link>
              </div>
            </div>
          )}
          {view === "details" && (
            <>
              {progress.some((s) => s === order.status) && (
                <div className={card}>
                  <h3 className="mb-3 font-semibold">Order Progress</h3>
                  <ol className="flex flex-wrap gap-2">
                    {progress.map((s, index) => (
                      <li
                        key={s}
                        className={`rounded-md px-2 py-1 text-xs ${index <= progress.findIndex((p) => p === order.status) ? "font-semibold text-[#194832]" : "text-gray-500"}`}
                      >
                        {index <= progress.findIndex((p) => p === order.status)
                          ? "✓ "
                          : ""}
                        {label(s)}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {order.status !== "CANCELLED" && (order.courierName || order.trackingNumber || order.estimatedDelivery || trackingLink) && (
                <section className={`${card} space-y-3`}>
                  <h3 className="font-semibold text-[#194832]">Courier tracking</h3>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {order.courierName && field("Courier", order.courierName)}
                    {order.trackingNumber && field("Tracking number", order.trackingNumber)}
                    {order.estimatedDelivery && field(
                      order.status === "DELIVERED" || order.status === "RETURNED" ? "Recorded estimated delivery" : "Estimated delivery",
                      date(order.estimatedDelivery),
                    )}
                  </dl>
                  {trackingLink && (
                    <div>
                      <a href={trackingLink} target="_blank" rel="noopener noreferrer" className={btn}>Track shipment ↗</a>
                      <p className="mt-1 break-all text-xs text-gray-600">Opens external courier site: {new URL(trackingLink).hostname}</p>
                    </div>
                  )}
                  <p className="text-xs text-gray-600">Courier details are provided by Deora. Delivery estimates may change.</p>
                </section>
              )}
              {state && (
                <section
                  id="payment-slip"
                  className={`${card} scroll-mt-40 space-y-3`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">Payment Information</h3>
                    {badge(state.label)}
                  </div>
                  <p className="text-sm">
                    Bank transfer · {money(order.totalAmount)}
                  </p>
                  {order.bankSlip?.status === "REJECTED" && (
                    <p className="text-sm text-red-700">
                      Receipt rejected:{" "}
                      {order.bankSlip.reason ?? "Contact support for details."}
                    </p>
                  )}
                  {order.bankSlip && (
                    <a
                      href={`/api/orders/${encodeURIComponent(order.id)}/slip`}
                      className={btn}
                    >
                      Download submitted slip
                    </a>
                  )}
                  {state.canUpload && (
                    <>
                      <dl className="grid gap-3 rounded-md bg-gray-50 p-3 sm:grid-cols-2">
                        {field("Bank", BANK_DETAILS.bank)}
                        {field("Branch", BANK_DETAILS.branch)}
                        {field("Account holder", BANK_DETAILS.accountName)}
                        {field("Account number", BANK_DETAILS.accountNumber)}
                      </dl>
                      <p className="text-sm text-gray-600">
                        Use order #{reference(order)} as your payment reference.
                      </p>
                      <CustomerSlipUpload key={order.id} orderId={order.id} />
                    </>
                  )}
                  {state.kind === "review" && (
                    <p className="text-sm text-gray-600">
                      Receipt submitted. Our team will verify it. Please do not
                      pay again.
                    </p>
                  )}
                  {state.kind === "verified" && (
                    <p className="text-sm text-gray-600">
                      Payment verified. No further payment action required.
                    </p>
                  )}
                  {state.kind === "closed" && (
                    <p className="text-sm text-gray-600">
                      Payment upload is unavailable for this order. Contact
                      support if needed.
                    </p>
                  )}
                </section>
              )}
            </>
          )}
          <section className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Order Summary</h3>
              <span className="text-xs text-gray-600">Read-only</span>
            </div>
            {order.items.map((i) => (
              <div
                key={i.id}
                className="space-y-2 border-t border-gray-200 pt-3"
              >
                {itemRow(i)}
                {view === "details" &&
                  order.status === "DELIVERED" &&
                  (reviewed.has(i.productId) ? (
                    <Link href="/account?tab=reviews" className={btn}>
                      My Review
                    </Link>
                  ) : (
                    <details>
                      <summary className={btn + " cursor-pointer"}>
                        Write a Review
                      </summary>
                      <div className="mt-2">
                        <OpenProductReviewForm productId={i.productId} />
                      </div>
                    </details>
                  ))}
              </div>
            ))}
            <dl className="space-y-2 border-t border-gray-200 pt-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt>Delivery fee</dt>
                <dd>
                  {order.shippingFee === null
                    ? "Not recorded"
                    : money(order.shippingFee)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 font-semibold">
                <dt>Total</dt>
                <dd>{money(order.totalAmount)}</dd>
              </div>
            </dl>
          </section>
          <section className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-4 sm:p-5">
            <div className="flex justify-between">
              <h3 className="font-semibold">Delivery & Order Information</h3>
              <span className="text-xs text-gray-600">Read-only</span>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {field("Recipient", order.customerName ?? "Not recorded")}
              {field("Contact number", order.phone ?? "Not recorded")}
              {field("Delivery address", order.shippingAddress)}
              {order.shippingDistrict && field("District", order.shippingDistrict)}
              {order.shippingMethod && field("Delivery method", shippingMethodLabel(order.shippingMethod))}
              {order.shippingWeightGrams != null && field("Package weight", `${order.shippingWeightGrams} g`)}
              {field(
                "Payment method",
                label(order.payment?.method ?? "Unknown"),
              )}
              {field(
                "Payment status",
                state?.label ?? label(order.payment?.status ?? "Unknown"),
              )}
              {field("Order reference", order.id)}
              {order.note && field("Order note", order.note)}
            </dl>
          </section>
          <p className="text-sm text-gray-600">
            Order details cannot be edited after placing an order. Need to
            request a change or cancellation?{" "}
            <Link
              href="/contact"
              className="font-medium text-[#194832] underline"
            >
              Contact support
            </Link>
            .
          </p>
        </>
      )}
    </section>
  );
}

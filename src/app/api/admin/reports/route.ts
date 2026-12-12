import { requireAdmin, authErrorResponse } from "@/lib/require-admin";
import { prisma } from "@/lib/prisma";
import { csvResponse, monthRange } from "@/lib/report-csv";
import { headers as productHeaders } from "@/lib/product-import";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const auth = await requireAdmin();
  const error = authErrorResponse(auth);
  if (error) return error;
  const q = new URL(req.url).searchParams;
  const type = q.get("type");
  if (type === "products" || type === "inventory") {
    const products = await prisma.product.findMany({
      include: { category: true, inventory: true },
      orderBy: { id: "asc" },
      take: 10001,
    });
    if (products.length > 10000)
      return new Response("Report too large", { status: 413 });
    if (type === "products")
      return csvResponse(
        "deora-products",
        productHeaders,
        products.map((p) => [
          p.id,
          p.name,
          p.categoryId,
          p.category.name,
          p.price.toFixed(2),
          p.description,
          p.ingredients,
          p.usage,
          p.image,
          p.isActive,
          p.sku,
          p.safetyInformation,
          p.storageInstructions,
        ]),
      );
    return csvResponse(
      "deora-current-stock",
      ["product_id", "name", "quantity", "active", "exported_at", "sku"],
      products.map((p) => [
        p.id,
        p.name,
        p.inventory?.quantity ?? 0,
        p.isActive,
        new Date().toISOString(),
        p.sku,
      ]),
    );
  }
  if (type !== "orders" && type !== "items")
    return new Response("Invalid report", { status: 400 });
  const month = q.get("month") ?? "";
  const range = monthRange(month);
  if (!range) return new Response("Invalid month", { status: 400 });
  const orders = await prisma.order.findMany({
    where: { createdAt: range },
    include: {
      payment: true,
      items: { include: { product: { select: { name: true } } } },
    },
    orderBy: { createdAt: "asc" },
    take: 10001,
  });
  if (orders.length > 10000)
    return new Response("Report too large", { status: 413 });
  if (type === "items")
    return csvResponse(
      `deora-order-items-${month}`,
      [
        "order_id",
        "item_id",
        "product_id",
        "current_product_name",
        "quantity",
        "unit_price_lkr",
        "line_total_lkr",
      ],
      orders.flatMap((o) =>
        o.items.map((i) => [
          o.id,
          i.id,
          i.productId,
          i.product.name,
          i.quantity,
          i.price.toFixed(2),
          i.price.mul(i.quantity).toFixed(2),
        ]),
      ),
    );
  return csvResponse(
    `deora-orders-${month}`,
    [
      "order_id",
      "created_at_utc",
      "order_status_current",
      "active",
      "payment_method",
      "payment_status_current",
      "order_total_lkr",
      "payment_amount_lkr",
      "paid_at_utc",
      "shipping_fee_lkr",
    ],
    orders.map((o) => [
      o.id,
      o.createdAt.toISOString(),
      o.status,
      ["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED"].includes(o.status),
      o.payment?.method,
      o.payment?.status,
      o.totalAmount.toFixed(2),
      o.payment?.amount.toFixed(2),
      o.payment?.paidAt?.toISOString(),
      o.shippingFee?.toFixed(2),
    ]),
  );
}

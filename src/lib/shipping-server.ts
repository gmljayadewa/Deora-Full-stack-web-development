import type { Prisma } from "@prisma/client";
import { DELIVERY_FEE } from "@/lib/shipping";
import {
  calculateShippingQuote, confirmShippingOption, ShippingError,
  type ShippingItem, type ShippingPayment, type ShippingSelection,
} from "@/lib/shipping-policy";

type Reader = Pick<Prisma.TransactionClient, "product" | "shippingRate">;

export function zoneShippingEnabled() {
  // Explicit server-only activation. Existing flat-rate checkout remains unchanged
  // while the business configures product weights and actual courier rates.
  return process.env.SHIPPING_ZONE_RATES_ENABLED === "true";
}

export async function loadShippingLines(db: Reader, items: ShippingItem[]) {
  const products = await db.product.findMany({
    where: { id: { in: items.map(i => i.productId) } },
  });
  if (products.length !== items.length || products.some(p => !p.isActive)) {
    throw new ShippingError("A product is no longer available. Refresh your cart.");
  }
  const quantities = new Map(items.map(i => [i.productId, i.quantity]));
  return products.map(product => ({ product, quantity: quantities.get(product.id)! }))
    .sort((a, b) => a.product.id.localeCompare(b.product.id));
}

export async function quoteShipping(
  db: Reader, district: string, payment: ShippingPayment, items: ShippingItem[],
) {
  const [lines, rates] = await Promise.all([
    loadShippingLines(db, items),
    db.shippingRate.findMany({ where: { district, enabled: true } }),
  ]);
  return { lines, quote: calculateShippingQuote(district, payment, lines, rates) };
}

export async function resolveZoneOrder(
  db: Reader, payment: ShippingPayment, items: ShippingItem[], selection: ShippingSelection,
) {
  const { lines, quote } = await quoteShipping(db, selection.district, payment, items);
  const option = confirmShippingOption(quote, selection);
  return {
    lines, totalAmount: option.totalCents / 100,
    shipping: {
      shippingDistrict: selection.district, shippingMethod: option.method,
      shippingFee: option.fee, shippingWeightGrams: option.weightGrams,
    },
  };
}

export function enforceShippingMode(selection: ShippingSelection | null) {
  const zones = zoneShippingEnabled();
  if (zones !== Boolean(selection)) {
    throw new ShippingError("Delivery settings changed. Refresh checkout and confirm delivery.", 409);
  }
  return zones;
}

export function legacyShippingSnapshot() {
  return { shippingFee: DELIVERY_FEE };
}

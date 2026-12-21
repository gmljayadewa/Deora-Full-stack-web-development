import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/require-admin";
import { rateLimit } from "@/lib/rate-limit";
import { DELIVERY_FEE } from "@/lib/shipping";
import { quoteShipping, zoneShippingEnabled } from "@/lib/shipping-server";
import { isShippingPayment, parseShippingItems, provinceForDistrict, record, ShippingError } from "@/lib/shipping-policy";

export const dynamic = "force-dynamic";

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Public configuration only: no customer information or pricing table.
export async function GET() {
  return reply({ mode: zoneShippingEnabled() ? "zones" : "flat", flatFee: DELIVERY_FEE });
}

export async function POST(request: Request) {
  const auth = await requireAuth();
  if ("error" in auth) return reply({ message: auth.error }, auth.status);
  if (!zoneShippingEnabled()) return reply({ message: "Shipping settings changed. Reload checkout." }, 409);
  if (!rateLimit(`shipping:quote:${auth.user.id}`, 60, 60_000)) {
    return reply({ message: "Too many requests. Please wait a moment." }, 429);
  }
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 32_768) return reply({ message: "Request too large" }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return reply({ message: "Invalid JSON" }, 400); }
    if (!record(body) || typeof body.district !== "string" ||
        !provinceForDistrict(body.district) || !isShippingPayment(body.paymentMethod)) {
      return reply({ message: "Select a valid delivery district and payment method." }, 400);
    }
    const items = parseShippingItems(body.items);
    if (!items) return reply({ message: "Invalid cart items" }, 400);
    const { quote } = await quoteShipping(prisma, body.district, body.paymentMethod, items);
    return reply(quote);
  } catch (error) {
    if (error instanceof ShippingError) return reply({ message: error.message }, error.status);
    console.error("Shipping quote failed");
    return reply({ message: "Delivery options are temporarily unavailable." }, 503);
  }
}

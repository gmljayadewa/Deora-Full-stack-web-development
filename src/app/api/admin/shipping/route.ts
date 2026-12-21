import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, authErrorResponse } from "@/lib/require-admin";
import { integerBetween, MAX_WEIGHT_GRAMS, parseShippingRate, record } from "@/lib/shipping-policy";
import { zoneShippingEnabled } from "@/lib/shipping-server";

export const dynamic = "force-dynamic";
function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  const auth = await requireAdmin();
  const failure = authErrorResponse(auth);
  if (failure) return failure;
  try {
    const [rates, products] = await Promise.all([
      prisma.shippingRate.findMany({ orderBy: [{ district: "asc" }, { method: "asc" }, { maxGrams: "asc" }] }),
      prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, sku: true, name: true, weightGrams: true },
        orderBy: { name: "asc" },
      }),
    ]);
    return reply({ rates, products, zoneMode: zoneShippingEnabled() });
  } catch {
    return reply({ message: "Failed to load shipping configuration." }, 503);
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin();
  const failure = authErrorResponse(auth);
  if (failure) return failure;
  // JSON-only mutations; same-origin requests from the admin console.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ message: "JSON required" }, 415);
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return reply({ message: "Origin not allowed" }, 403);
  }
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 8192) return reply({ message: "Request too large" }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return reply({ message: "Invalid JSON" }, 400); }
    if (!record(body)) return reply({ message: "Invalid configuration" }, 400);
    if (body.action === "saveRate") {
      const rate = parseShippingRate(body.rate);
      if (!rate) return reply({ message: "Invalid district, method, weight band, packaging, fee or availability." }, 400);
      const { district, method, maxGrams, fee, packagingGrams, cod, enabled } = rate;
      await prisma.shippingRate.upsert({
        where: { district_method_maxGrams: { district, method, maxGrams } },
        create: rate,
        update: { fee, packagingGrams, cod, enabled },
      });
      return reply({ message: "Rate saved." });
    }
    if (body.action === "saveWeight") {
      if (typeof body.productId !== "string" || body.productId.length > 128 ||
          !integerBetween(body.weightGrams, 1, MAX_WEIGHT_GRAMS)) {
        return reply({ message: "Enter a whole product weight in grams." }, 400);
      }
      const updated = await prisma.product.updateMany({
        where: { id: body.productId, isActive: true },
        data: { weightGrams: body.weightGrams },
      });
      if (!updated.count) return reply({ message: "Active product not found" }, 404);
      return reply({ message: "Product weight saved." });
    }
    return reply({ message: "Unknown action" }, 400);
  } catch {
    return reply({ message: "Shipping configuration could not be saved." }, 503);
  }
}

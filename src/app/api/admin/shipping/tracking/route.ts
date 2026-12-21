import type { Prisma, OrderStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin, authErrorResponse } from "@/lib/require-admin";
import { rateLimit } from "@/lib/rate-limit";
import {
  canClearTracking, canEditTracking, TRACKING_EDITABLE_STATUSES,
  TRACKING_COMPLETED_STATUSES, validateTrackingUpdate,
} from "@/lib/courier-tracking";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 20;
const select = {
  id: true, status: true, updatedAt: true, shippingDistrict: true,
  shippingMethod: true, courierName: true, trackingNumber: true,
  trackingUrl: true, estimatedDelivery: true,
} satisfies Prisma.OrderSelect;

function reply(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  const auth = await requireAdmin();
  const errorResponse = authErrorResponse(auth);
  if (errorResponse) return errorResponse;

  const params = new URL(request.url).searchParams;
  const q = (params.get("q") ?? "").trim();
  const filter = params.get("filter") ?? "active";
  const rawPage = params.get("page") ?? "1";
  const page = Number(rawPage);
  if (q.length > 128 || !["active", "completed", "all"].includes(filter) ||
      !/^[1-9][0-9]{0,3}$/.test(rawPage) ||
      !Number.isSafeInteger(page) || page < 1 || page > 1000) {
    return reply({ message: "Invalid tracking search." }, 400);
  }
  const statuses: OrderStatus[] = filter === "active"
    ? [...TRACKING_EDITABLE_STATUSES]
    : filter === "completed"
      ? [...TRACKING_COMPLETED_STATUSES]
      : [...TRACKING_EDITABLE_STATUSES, ...TRACKING_COMPLETED_STATUSES];
  const where: Prisma.OrderWhereInput = {
    status: { in: statuses },
    ...(q ? { OR: [
      { id: { contains: q, mode: "insensitive" } },
      { trackingNumber: { contains: q, mode: "insensitive" } },
    ] } : {}),
  };
  try {
    const rows = await prisma.order.findMany({
      where, select,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE + 1,
    });
    return reply({ orders: rows.slice(0, PAGE_SIZE), page, hasMore: rows.length > PAGE_SIZE && page < 1000 });
  } catch {
    return reply({ message: "Could not load courier tracking orders." }, 503);
  }
}

export async function PATCH(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return reply({ message: auth.error }, auth.status);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return reply({ message: "JSON required." }, 415);
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply({ message: "Origin not allowed." }, 403);
  if (!rateLimit(`admin:tracking:${auth.user.id}`, 60, 60_000)) return reply({ message: "Too many tracking updates." }, 429);
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 8192) return reply({ message: "Request too large." }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return reply({ message: "Invalid JSON." }, 400); }
    const result = validateTrackingUpdate(body);
    if (!result.ok) return reply({ message: result.message }, 400);
    const { orderId, expectedUpdatedAt, courierName, trackingNumber, trackingUrl, estimatedDelivery } = result.update;
    const current = await prisma.order.findUnique({
      where: { id: orderId }, select: { status: true, updatedAt: true },
    });
    if (!current) return reply({ message: "Order not found." }, 404);
    if (!canEditTracking(current.status)) return reply({ message: "Tracking can only be changed for active dispatch orders." }, 409);
    if (current.updatedAt.getTime() !== expectedUpdatedAt.getTime()) return reply({ message: "Order changed. Refresh before saving tracking." }, 409);
    if (!courierName && !canClearTracking(current.status)) return reply({ message: "Tracking cannot be cleared after dispatch." }, 400);
    // Single conditional write prevents overwriting a concurrent order status change.
    // Never mutate status, payment, inventory or shipping price from this endpoint.
    const updated = await prisma.order.updateMany({
      where: { id: orderId, status: current.status, updatedAt: expectedUpdatedAt },
      data: { courierName, trackingNumber, trackingUrl, estimatedDelivery,
        updatedAt: new Date(Math.max(Date.now(), expectedUpdatedAt.getTime() + 1)),
      },
    });
    if (updated.count !== 1) return reply({ message: "Order changed. Refresh before saving tracking." }, 409);
    return reply({ message: "Courier tracking saved." });
  } catch {
    return reply({ message: "Courier tracking could not be saved." }, 503);
  }
}

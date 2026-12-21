import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  admin: vi.fn(), findUnique: vi.fn(), findMany: vi.fn(), updateMany: vi.fn(),
}));
vi.mock("@/lib/require-admin", () => ({
  requireAdmin: mocks.admin,
  authErrorResponse: (result: { error?: string; status?: number }) =>
    result.error ? NextResponse.json({ message: result.error }, { status: result.status }) : null,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { order: { findUnique: mocks.findUnique, findMany: mocks.findMany, updateMany: mocks.updateMany } },
}));
import { GET, PATCH } from "../src/app/api/admin/shipping/tracking/route";

const version = "2026-12-18T08:30:00.000Z";
const valid = {
  orderId: "order-1", expectedUpdatedAt: version, courierName: "Test courier",
  trackingNumber: "LK-123456", trackingUrl: "https://courier.example.com/track",
  estimatedDelivery: "2026-12-22",
};
function request(body: unknown, origin = "http://localhost") {
  return new Request("http://localhost/api/admin/shipping/tracking", {
    method: "PATCH", headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.admin.mockResolvedValue({ user: { id: "test-admin", role: "ADMIN" } });
  mocks.findUnique.mockResolvedValue({ status: "PROCESSING", updatedAt: new Date(version) });
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.findMany.mockResolvedValue([]);
});

describe("Courier tracking API", () => {
  it("requires admin authorization for reads and writes", async () => {
    mocks.admin.mockResolvedValue({ error: "Forbidden", status: 403 });
    expect((await GET(new Request("http://localhost/api/admin/shipping/tracking"))).status).toBe(403);
    expect((await PATCH(request(valid))).status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
  it("rejects cross-origin mutations and unsafe links", async () => {
    expect((await PATCH(request(valid, "https://other.example.com"))).status).toBe(403);
    expect((await PATCH(request({ ...valid, trackingUrl: "javascript:alert(1)" }))).status).toBe(400);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
  it("updates only the tracking snapshot and version, regardless of additional fields", async () => {
    expect((await PATCH(request({ ...valid, status: "DELIVERED", paymentStatus: "PAID", totalAmount: 0 }))).status).toBe(200);
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "order-1", status: "PROCESSING", updatedAt: new Date(version) },
      data: { courierName: valid.courierName, trackingNumber: valid.trackingNumber,
        trackingUrl: valid.trackingUrl, estimatedDelivery: new Date("2026-12-22T00:00:00.000Z"),
        updatedAt: expect.any(Date),
      },
    });
  });
  it("rejects a stale version or a concurrent status change", async () => {
    mocks.findUnique.mockResolvedValueOnce({ status: "PROCESSING", updatedAt: new Date("2026-12-18T08:31:00.000Z") });
    expect((await PATCH(request(valid))).status).toBe(409);
    expect(mocks.updateMany).not.toHaveBeenCalled();
    mocks.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await PATCH(request(valid))).status).toBe(409);
  });
  it("prevents changing terminal or pending orders and clearing dispatched tracking", async () => {
    mocks.findUnique.mockResolvedValueOnce({ status: "DELIVERED", updatedAt: new Date(version) });
    expect((await PATCH(request(valid))).status).toBe(409);
    mocks.findUnique.mockResolvedValueOnce({ status: "PENDING", updatedAt: new Date(version) });
    expect((await PATCH(request(valid))).status).toBe(409);
    mocks.findUnique.mockResolvedValueOnce({ status: "SHIPPED", updatedAt: new Date(version) });
    expect((await PATCH(request({ ...valid, courierName: "", trackingNumber: "", trackingUrl: "", estimatedDelivery: "" }))).status).toBe(400);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
  it("returns a bounded minimal shipment list without customer or payment data", async () => {
    const response = await GET(new Request("http://localhost/api/admin/shipping/tracking?filter=active&page=2&q=LK"));
    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20, take: 21,
      select: { id: true, status: true, updatedAt: true, shippingDistrict: true, shippingMethod: true, courierName: true, trackingNumber: true, trackingUrl: true, estimatedDelivery: true },
    }));
    expect((await GET(new Request("http://localhost/api/admin/shipping/tracking?page=-1"))).status).toBe(400);
  });
});

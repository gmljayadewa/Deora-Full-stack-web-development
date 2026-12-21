import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), admin: vi.fn(), rates: vi.fn(), products: vi.fn(),
  upsert: vi.fn(), update: vi.fn(),
}));
vi.mock("@/lib/require-admin", () => ({
  requireAuth: mocks.auth,
  requireAdmin: mocks.admin,
  authErrorResponse: (result: { error?: string; status?: number }) =>
    result.error ? NextResponse.json({ message: result.error }, { status: result.status }) : null,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    shippingRate: { findMany: mocks.rates, upsert: mocks.upsert },
    product: { findMany: mocks.products, updateMany: mocks.update },
  },
}));
import { GET as getAdmin, POST as saveAdmin } from "../src/app/api/admin/shipping/route";
import { GET as getMode, POST as quote } from "../src/app/api/shipping/quote/route";

const admin = { user: { id: "admin", role: "ADMIN" } };
const customer = { user: { id: "customer", role: "CUSTOMER" } };
const validRate = { district: "Kurunegala", method: "PRIVATE_COURIER", maxGrams: 1000, fee: 450, packagingGrams: 100, cod: true, enabled: true };
function request(path: string, body: unknown) {
  return new Request(`http://localhost${path}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SHIPPING_ZONE_RATES_ENABLED", "false");
  mocks.admin.mockResolvedValue(admin);
  mocks.auth.mockResolvedValue(customer);
  mocks.rates.mockResolvedValue([validRate]);
  mocks.products.mockResolvedValue([{ id: "p", isActive: true, weightGrams: 200, price: 500 }]);
  mocks.update.mockResolvedValue({ count: 1 });
});

afterEach(() => { vi.unstubAllEnvs(); });

describe("Shipping API contracts", () => {
  it("denies non-admins for rate configuration reads and writes", async () => {
    mocks.admin.mockResolvedValue({ error: "Forbidden", status: 403 });
    expect((await getAdmin()).status).toBe(403);
    expect((await saveAdmin(request("/api/admin/shipping", { action: "saveRate", rate: validRate }))).status).toBe(403);
    expect(mocks.rates).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("saves a validated rate without accepting arbitrary fields", async () => {
    expect((await saveAdmin(request("/api/admin/shipping", { action: "saveRate", rate: validRate }))).status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: validRate }));
    expect((await saveAdmin(request("/api/admin/shipping", { action: "saveRate", rate: { ...validRate, fee: -50 } }))).status).toBe(400);
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });
  it("keeps flat-rate mode until explicit activation", async () => {
    expect(await (await getMode()).json()).toEqual({ mode: "flat", flatFee: 400 });
    expect((await quote(request("/api/shipping/quote", {}))).status).toBe(409);
    expect(mocks.products).not.toHaveBeenCalled();
  });
  it("requires authentication for customer quotes", async () => {
    mocks.auth.mockResolvedValue({ error: "Unauthorized", status: 401 });
    expect((await quote(request("/api/shipping/quote", {}))).status).toBe(401);
    expect(mocks.products).not.toHaveBeenCalled();
  });
  it("calculates the quote from database prices and weights, not client totals", async () => {
    vi.stubEnv("SHIPPING_ZONE_RATES_ENABLED", "true");
    const response = await quote(request("/api/shipping/quote", {
      district: "Kurunegala", paymentMethod: "COD", items: [{ productId: "p", quantity: 2, price: 1, weightGrams: 1 }], fee: 0,
    }));
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.options).toEqual([{ method: "PRIVATE_COURIER", fee: 450, weightGrams: 500, maxGrams: 1000, totalCents: 145000 }]);
  });
});

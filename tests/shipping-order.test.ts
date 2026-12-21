import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  products: vi.fn(), rates: vi.fn(), create: vi.fn(), transaction: vi.fn(),
  deduct: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  TX_OPTIONS: {},
  prisma: {
    user: { findUnique: vi.fn(async () => ({ email: "test@example.invalid", emailVerified: true })) },
    order: { findUnique: vi.fn(async () => null) },
    product: { findMany: mocks.products },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/require-admin", () => ({
  requireAuth: vi.fn(async () => ({ user: { id: "shipping-order-test-customer" } })),
  requireAdmin: vi.fn(), authErrorResponse: vi.fn(),
}));
vi.mock("@/lib/checkout-availability", () => ({ isCheckoutEnabled: () => true }));
vi.mock("@/lib/order-email", () => ({ queueOrderEmail: vi.fn(), queueAdminEmail: vi.fn() }));
vi.mock("@/services/inventory.service", () => ({
  decrementStock: mocks.deduct, OutOfStockError: class extends Error {},
}));
import { POST } from "../src/app/api/orders/route";

const rate = {
  district: "Kurunegala", method: "PRIVATE_COURIER", maxGrams: 1000,
  fee: 450, packagingGrams: 100, cod: true, enabled: true,
};
const selection = {
  district: "Kurunegala", method: "PRIVATE_COURIER",
  expectedFee: 450, expectedWeightGrams: 500, expectedTotalCents: 145000,
};
const address = {
  street: "Test address", province: "North Western", district: "Kurunegala",
  city: "Kurunegala", postalCode: "60000", manual: false,
};
function request(key: string, shippingSelection?: unknown, deliveryAddress: unknown = address) {
  return new NextRequest("http://localhost/api/orders", {
    method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({
      paymentMethod: "COD", shippingAddress: "Test address",
      items: [{ productId: "p", quantity: 2 }],
      ...(shippingSelection !== undefined ? { shippingSelection, deliveryAddress } : {}),
    }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SHIPPING_ZONE_RATES_ENABLED", "true");
  mocks.products.mockResolvedValue([{ id: "p", name: "Test product", weightGrams: 200, price: 500, isActive: true }]);
  mocks.rates.mockResolvedValue([rate]);
  mocks.create.mockImplementation(async ({ data }) => ({ id: "order", totalAmount: data.totalAmount }));
  mocks.transaction.mockImplementation(async callback => callback({
    product: { findMany: mocks.products },
    shippingRate: { findMany: mocks.rates },
    order: { create: mocks.create },
  }));
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("Order shipping price verification (mocked database)", () => {
  it("stores calculated delivery snapshot and matching payment total", async () => {
    const result = await POST(request("zone-valid", selection));
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ total: 1450 });
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      shippingFee: 450, shippingDistrict: "Kurunegala", shippingMethod: "PRIVATE_COURIER",
      shippingWeightGrams: 500, totalAmount: 1450,
      shippingAddress: "Test address\nKurunegala 60000\nDistrict: Kurunegala\nProvince: North Western\nSri Lanka",
      payment: { create: { amount: 1450, method: "CASH_ON_DELIVERY", status: "PENDING" } },
    }) });
    expect(mocks.deduct).toHaveBeenCalledTimes(1);
  });
  it("rejects tampered fee before order or inventory writes", async () => {
    expect((await POST(request("zone-tampered", { ...selection, expectedFee: 1 }))).status).toBe(409);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.deduct).not.toHaveBeenCalled();
  });
  it("rejects COD when the weight band does not support it", async () => {
    mocks.rates.mockResolvedValue([{ ...rate, cod: false }]);
    expect((await POST(request("zone-no-cod", selection))).status).toBe(409);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.deduct).not.toHaveBeenCalled();
  });
  it("rejects a delivery address from a different pricing district before writes", async () => {
    const differentDistrict = { ...address, province: "Western", district: "Colombo", city: "Colombo 8 (Borella)", postalCode: "00800" };
    expect((await POST(request("zone-wrong-district", selection, differentDistrict))).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.deduct).not.toHaveBeenCalled();
  });
  it("rejects a missing structured address before writes", async () => {
    expect((await POST(request("zone-no-address", selection, null))).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("requires a quote selection in zone mode", async () => {
    expect((await POST(request("zone-missing"))).status).toBe(409);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("keeps the previous flat fee in setup mode", async () => {
    vi.stubEnv("SHIPPING_ZONE_RATES_ENABLED", "false");
    const result = await POST(request("flat-legacy"));
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ total: 1400 });
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ shippingFee: 400, totalAmount: 1400 }) });
    expect(mocks.rates).not.toHaveBeenCalled();
  });
});

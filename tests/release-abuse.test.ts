import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createHash } from "node:crypto";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  createUser: vi.fn(),
  hash: vi.fn(),
  email: vi.fn(),
  order: vi.fn(),
  products: vi.fn(),
  transaction: vi.fn(),
  userId: "abuse-test-customer",
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: mocks.user, create: mocks.createUser },
    order: { findUnique: mocks.order },
    product: { findMany: mocks.products },
    $transaction: mocks.transaction,
  },
  TX_OPTIONS: {},
}));
vi.mock("bcryptjs", () => ({ default: { hash: mocks.hash } }));
vi.mock("@/lib/email-verification", () => ({
  sendVerificationEmail: mocks.email,
  hashToken: vi.fn(),
}));
vi.mock("@/lib/require-admin", () => ({
  requireAuth: async () => ({ user: { id: mocks.userId } }),
  requireAdmin: vi.fn(),
  authErrorResponse: () => null,
}));
vi.mock("@/lib/shipping", () => ({ DELIVERY_FEE: 400 }));
vi.mock("@/services/inventory.service", () => ({
  decrementStock: vi.fn(),
  OutOfStockError: class extends Error {},
}));
vi.mock("@/lib/checkout-availability", () => ({ isCheckoutEnabled: () => true }));
vi.mock("@/lib/order-email", () => ({ queueOrderEmail: vi.fn(), queueAdminEmail: vi.fn() }));

import { POST as register } from "../src/app/api/auth/register/route";
import { PUT as resend } from "../src/app/api/auth/verify-email/route";
import { POST as order } from "../src/app/api/orders/route";

function registration(ip: string, body: string) {
  return register(new Request("http://localhost/api/auth/register", {
    method: "POST", headers: { "x-forwarded-for": ip }, body,
  }));
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue(null);
  mocks.order.mockResolvedValue(null);
  mocks.products.mockResolvedValue([]);
});

describe("Release API abuse protections", () => {
  it("blocks registration bursts before DB or bcrypt", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await registration("192.0.2.1", "{}")).status).toBe(400);
    }
    const blocked = await registration("192.0.2.1", "{}");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.hash).not.toHaveBeenCalled();
    expect((await registration("192.0.2.2", "{}")).status).toBe(400);
  });

  it("rejects an oversized registration body before DB work", async () => {
    expect((await registration("192.0.2.3", JSON.stringify({ name: "a".repeat(8192) }))).status).toBe(413);
    expect(mocks.user).not.toHaveBeenCalled();
  });

  it("rejects a password exceeding bcrypt's byte limit", async () => {
    const response = await registration("192.0.2.4", JSON.stringify({
      name: "Test", email: "test@example.com", password: "é".repeat(37),
    }));
    expect(response.status).toBe(400);
    expect(mocks.hash).not.toHaveBeenCalled();
  });

  it("blocks resend across multiple email addresses from the same IP", async () => {
    const request = (i: number) => new Request("http://localhost/api/auth/verify-email", {
      method: "PUT", headers: { "x-forwarded-for": "192.0.2.5" },
      body: JSON.stringify({ email: `test${i}@example.com` }),
    });
    for (let i = 0; i < 10; i++) expect((await resend(request(i))).status).toBe(200);
    expect((await resend(request(10))).status).toBe(429);
    expect(mocks.user).toHaveBeenCalledTimes(10);
    expect(mocks.email).not.toHaveBeenCalled();
  });

  it("caps new orders without blocking an existing idempotent retry", async () => {
    mocks.user.mockResolvedValue({ email: "test@example.com", emailVerified: new Date() });
    const items = [{ productId: "nonexistent-product", quantity: 1 }];
    const payload = { paymentMethod: "COD", shippingAddress: "Test address", items };
    const request = (key: string) => new NextRequest("http://localhost/api/orders", {
      method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify(payload),
    });
    for (let i = 0; i < 10; i++) expect((await order(request(`new-${i}`))).status).toBe(400);
    const blocked = await order(request("new-10"));
    expect(blocked.status).toBe(429);
    expect(mocks.products).toHaveBeenCalledTimes(10);
    expect(mocks.transaction).not.toHaveBeenCalled();

    const idempotencyHash = createHash("sha256").update(JSON.stringify({
      userId: mocks.userId, method: "CASH_ON_DELIVERY", shippingAddress: payload.shippingAddress,
      customerName: null, phone: null, note: null, items,
    })).digest("hex");
    mocks.order.mockResolvedValue({ id: "existing-order", totalAmount: 500, idempotencyHash });
    const duplicate = await order(request("existing"));
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toMatchObject({ orderId: "existing-order", duplicate: true });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});

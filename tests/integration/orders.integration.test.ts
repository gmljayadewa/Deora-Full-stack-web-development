// Run against an isolated local PostgreSQL test database, never the production database.
import { randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import jwt from "jsonwebtoken";
import type { PrismaClient } from "@prisma/client";

const requestContext = new AsyncLocalStorage<string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "token" ? { value: requestContext.getStore() } : undefined,
  }),
}));

const testUrl = process.env.DEORA_INTEGRATION_DB_URL;

describe.skipIf(!testUrl)("Orders and payments with PostgreSQL", () => {
  const runId = randomUUID();
  const users = {
    customer: `${runId}-customer`,
    other: `${runId}-other`,
    admin: `${runId}-admin`,
  };
  const emails = Object.values(users).map((id) => `${id}@example.invalid`);
  const categoryId = `${runId}-category`;
  let db: PrismaClient;
  let createOrder: typeof import("../../src/app/api/orders/route").POST;
  let updateOrder: typeof import("../../src/app/api/orders/[orderId]/route").PATCH;
  let getSlip: typeof import("../../src/app/api/orders/[orderId]/slip/route").GET;
  let uploadSlip: typeof import("../../src/app/api/orders/[orderId]/slip/route").POST;
  let verifySlip: typeof import("../../src/app/api/orders/[orderId]/slip/route").PATCH;

  beforeAll(async () => {
    const url = new URL(testUrl!);
    if (
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      url.pathname !== "/deora_test" ||
      !["postgres:", "postgresql:"].includes(url.protocol)
    ) {
      throw new Error(
        "Integration tests require local PostgreSQL database deora_test.",
      );
    }

    vi.stubEnv("DATABASE_URL", testUrl!);
    vi.stubEnv("JWT_SECRET", "deora-integration-test-only");
    vi.stubEnv("CHECKOUT_ENABLED", "true");
    vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "");
    ({ prisma: db } = await import("../../src/lib/prisma"));
    ({ POST: createOrder } = await import("../../src/app/api/orders/route"));
    ({ PATCH: updateOrder } =
      await import("../../src/app/api/orders/[orderId]/route"));
    ({
      GET: getSlip,
      POST: uploadSlip,
      PATCH: verifySlip,
    } = await import("../../src/app/api/orders/[orderId]/slip/route"));

    await db.user.createMany({
      data: Object.entries(users).map(([role, id], index) => ({
        id,
        name: role,
        email: emails[index],
        password: "unused-test-password",
        emailVerified: new Date(),
        role: role === "admin" ? "ADMIN" : "CUSTOMER",
      })),
    });
    await db.category.create({
      data: { id: categoryId, name: `Integration ${runId}` },
    });
  }, 20_000);

  afterAll(async () => {
    if (db) {
      try {
        const orders = await db.order.findMany({
          where: { userId: { in: Object.values(users) } },
          select: { id: true },
        });
        await db.paymentAudit.deleteMany({
          where: { orderId: { in: orders.map((order) => order.id) } },
        });
        await db.emailJob.deleteMany({ where: { recipient: { in: emails } } });
        await db.order.deleteMany({
          where: { userId: { in: Object.values(users) } },
        });
        await db.product.deleteMany({ where: { categoryId } });
        await db.category.deleteMany({ where: { id: categoryId } });
        await db.user.deleteMany({
          where: { id: { in: Object.values(users) } },
        });
      } finally {
        await db.$disconnect();
      }
    }
    vi.unstubAllEnvs();
  }, 20_000);

  function asUser<T>(userId: string, action: () => Promise<T>) {
    const token = jwt.sign(
      { id: userId, sessionVersion: 0 },
      process.env.JWT_SECRET!,
    );
    return requestContext.run(token, action);
  }

  async function product(stock: number) {
    const result = await db.product.create({
      data: {
        categoryId,
        name: "Integration product",
        price: 125,
        ingredients: "Test",
        usage: "Test",
        inventory: { create: { quantity: stock } },
      },
    });
    return result.id;
  }

  async function quantity(productId: string) {
    return (await db.inventory.findUniqueOrThrow({ where: { productId } }))
      .quantity;
  }

  function checkout(
    userId: string,
    items: { productId: string; quantity: number }[],
    key = randomUUID(),
    paymentMethod: "COD" | "BANK" = "COD",
    shippingAddress = "Test address",
  ) {
    return asUser(userId, () =>
      createOrder(
        new NextRequest("http://localhost/api/orders", {
          method: "POST",
          headers: {
            "Idempotency-Key": key,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ paymentMethod, shippingAddress, items }),
        }),
      ),
    );
  }

  function cancel(orderId: string) {
    return asUser(users.admin, () =>
      updateOrder(
        new NextRequest(`http://localhost/api/orders/${orderId}`, {
          method: "PATCH",
          body: JSON.stringify({ orderStatus: "CANCELLED" }),
        }),
        { params: Promise.resolve({ orderId }) },
      ),
    );
  }

  it("allows only one of two customers to purchase the last unit", async () => {
    const id = await product(1);
    const items = [{ productId: id, quantity: 1 }];
    const responses = await Promise.all([
      checkout(users.customer, items),
      checkout(users.other, items),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 400,
    ]);
    expect(await quantity(id)).toBe(0);
    expect(await db.orderItem.count({ where: { productId: id } })).toBe(1);
  });

  it("returns the same order for concurrent requests sharing an idempotency key", async () => {
    const id = await product(1);
    const items = [{ productId: id, quantity: 1 }];
    const key = randomUUID();
    const responses = await Promise.all([
      checkout(users.customer, items, key),
      checkout(users.customer, items, key),
    ]);
    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    const results = await Promise.all(
      responses.map((response) => response.json()),
    );
    expect(results[0].orderId).toEqual(results[1].orderId);
    expect(results.map((result) => result.duplicate).sort()).toEqual([
      false,
      true,
    ]);
    expect(await quantity(id)).toBe(0);
    expect(await db.orderItem.count({ where: { productId: id } })).toBe(1);
    const conflict = await checkout(
      users.customer,
      items,
      key,
      "COD",
      "Changed address",
    );
    expect(conflict.status).toBe(409);
  });

  it("rolls back all stock and order writes if any item is unavailable", async () => {
    const ids = [await product(0), await product(0)].sort();
    await db.inventory.update({
      where: { productId: ids[0] },
      data: { quantity: 2 },
    });
    const key = randomUUID();
    const response = await checkout(
      users.customer,
      ids.map((productId) => ({
        productId,
        quantity: 1,
      })),
      key,
    );
    expect(response.status).toBe(400);
    expect(await quantity(ids[0])).toBe(2);
    expect(await quantity(ids[1])).toBe(0);
    expect(
      await db.order.findUnique({
        where: {
          userId_idempotencyKey: {
            userId: users.customer,
            idempotencyKey: key,
          },
        },
      }),
    ).toBeNull();
  });

  it("restores stock exactly once when cancellation is requested concurrently", async () => {
    const id = await product(2);
    const placed = await checkout(users.customer, [
      { productId: id, quantity: 2 },
    ]);
    expect(placed.status).toBe(200);
    const { orderId } = await placed.json();
    expect(await quantity(id)).toBe(0);

    const responses = await Promise.all([cancel(orderId), cancel(orderId)]);
    expect(responses.some((response) => response.status === 200)).toBe(true);
    expect(
      responses.every((response) => [200, 409].includes(response.status)),
    ).toBe(true);
    expect((await cancel(orderId)).status).toBe(200);
    expect(await quantity(id)).toBe(2);
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { payment: true },
    });
    expect(order.status).toBe("CANCELLED");
    expect(
      await db.paymentAudit.count({
        where: { orderId, action: "ORDER_CANCELLED" },
      }),
    ).toBe(1);
  });

  it("protects bank slips and records one approval, payment and audit under concurrent verification", async () => {
    const id = await product(1);
    const placed = await checkout(
      users.customer,
      [{ productId: id, quantity: 1 }],
      randomUUID(),
      "BANK",
    );
    expect(placed.status).toBe(200);
    const { orderId } = await placed.json();
    const ctx = { params: Promise.resolve({ orderId }) };
    const form = new FormData();
    const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
    form.append("slip", new File([png], "test.png", { type: "image/png" }));
    const uploaded = await asUser(users.customer, () =>
      uploadSlip(
        new NextRequest(`http://localhost/api/orders/${orderId}/slip`, {
          method: "POST",
          body: form,
        }),
        ctx,
      ),
    );
    expect(uploaded.status).toBe(201);
    const download = (userId: string) =>
      asUser(userId, () =>
        getSlip(
          new NextRequest(`http://localhost/api/orders/${orderId}/slip`),
          ctx,
        ),
      );
    expect((await download(users.other)).status).toBe(404);
    expect((await download(users.customer)).status).toBe(200);
    const reference = randomUUID();
    const approve = (userId: string) =>
      asUser(userId, () =>
        verifySlip(
          new NextRequest(`http://localhost/api/orders/${orderId}/slip`, {
            method: "PATCH",
            body: JSON.stringify({ status: "APPROVED", reference }),
          }),
          ctx,
        ),
      );
    expect((await approve(users.customer)).status).toBe(403);
    const results = await Promise.all([
      approve(users.admin),
      approve(users.admin),
    ]);
    expect(results.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
    const order = await db.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { bankSlip: true, payment: true },
    });
    expect(order.status).toBe("CONFIRMED");
    expect(order.bankSlip?.status).toBe("APPROVED");
    expect(order.payment).toMatchObject({
      status: "PAID",
      transactionId: reference,
    });
    expect(
      await db.paymentAudit.count({ where: { orderId, action: "APPROVED" } }),
    ).toBe(1);
    expect(await quantity(id)).toBe(0);
  });
});

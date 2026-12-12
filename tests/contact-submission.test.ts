import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/prisma", () => ({
  prisma: { emailJob: { create: mocks.create } },
}));

import { POST as contact } from "../src/app/api/contact/route";
import { POST as checkoutContact } from "../src/app/api/checkout/contact/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({});
});

function request(path: string, body: object, ip: string) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("Shared contact submission", () => {
  it("queues the same email payload from both endpoints", async () => {
    const body = {
      name: "Test",
      email: "test@example.invalid",
      message: "A valid test inquiry.",
    };
    const replies = await Promise.all([
      contact(request("/api/contact", body, "192.0.2.110")),
      checkoutContact(request("/api/checkout/contact", body, "192.0.2.111")),
    ]);
    expect(replies.map((reply) => reply.status)).toEqual([202, 202]);
    expect(mocks.create).toHaveBeenCalledTimes(2);
    expect(mocks.create.mock.calls[0]).toEqual(mocks.create.mock.calls[1]);
  });

  it("rejects invalid input without queuing email from either endpoint", async () => {
    const body = {
      name: "Test",
      email: "invalid-email",
      message: "A valid test inquiry.",
    };
    expect(
      (await contact(request("/api/contact", body, "192.0.2.112"))).status,
    ).toBe(400);
    expect(
      (
        await checkoutContact(
          request("/api/checkout/contact", body, "192.0.2.113"),
        )
      ).status,
    ).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

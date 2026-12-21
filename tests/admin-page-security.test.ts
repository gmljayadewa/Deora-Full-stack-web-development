import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  redirect: vi.fn((path: string) => { throw new Error("redirect:" + path); }),
}));

vi.mock("@/lib/require-admin", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
// React's actual cache is scoped to server rendering; use the function directly here.
vi.mock("react", async (importOriginal) => ({
  ...await importOriginal<typeof import("react")>(),
  cache: <T,>(fn: T) => fn,
}));

import { requireAdminPage } from "@/lib/require-admin-page";

describe("Admin page authorization", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each([401, 403])("redirects unauthorized access (%s) without returning an admin", async (status) => {
    mocks.requireAdmin.mockResolvedValue({ error: "Denied", status });
    await expect(requireAdminPage()).rejects.toThrow("redirect:/admin/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/admin/login");
  });

  it("fails closed when the authentication database is unavailable", async () => {
    mocks.requireAdmin.mockResolvedValue({ error: "Unavailable", status: 503 });
    await expect(requireAdminPage()).rejects.toThrow("Authentication service temporarily unavailable.");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("allows a verified current administrator", async () => {
    const user = { id: "admin-test", role: "ADMIN", sessionVersion: 2 };
    mocks.requireAdmin.mockResolvedValue({ user });
    await expect(requireAdminPage()).resolves.toEqual(user);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});

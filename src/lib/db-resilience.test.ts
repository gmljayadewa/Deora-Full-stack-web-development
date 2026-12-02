import { describe, it, expect, vi } from "vitest";

import { isTransientDbError, withDbReadRetry } from "./db-resilience";

describe("Database resilience", () => {
  it("identifies connection timeout errors", () => {
    expect(isTransientDbError({ code: "ETIMEDOUT" })).toBe(true);
  });

  it("identifies terminated connections", () => {
    expect(
      isTransientDbError(new Error("Connection terminated unexpectedly")),
    ).toBe(true);
  });

  it("identifies nested connection errors", () => {
    expect(
      isTransientDbError({
        cause: { code: "ECONNRESET" },
      }),
    ).toBe(true);
  });

  it("does not retry unique constraint errors", () => {
    expect(isTransientDbError({ code: "P2002" })).toBe(false);
  });

  it("returns successful results without retrying", async () => {
    const operation = vi.fn().mockResolvedValue("success");

    await expect(withDbReadRetry(operation)).resolves.toBe("success");

    expect(operation).toHaveBeenCalledTimes(1);
  });

  it("retries a temporary failure once", async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce({ code: "ETIMEDOUT" })
      .mockResolvedValueOnce("success");

    await expect(withDbReadRetry(operation)).resolves.toBe("success");

    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("stops after the second failure", async () => {
    const error = { code: "ETIMEDOUT" };
    const operation = vi.fn().mockRejectedValue(error);

    await expect(withDbReadRetry(operation)).rejects.toEqual(error);

    expect(operation).toHaveBeenCalledTimes(2);
  });

  it("does not retry permanent errors", async () => {
    const error = { code: "P2002" };
    const operation = vi.fn().mockRejectedValue(error);

    await expect(withDbReadRetry(operation)).rejects.toEqual(error);

    expect(operation).toHaveBeenCalledTimes(1);
  });
});

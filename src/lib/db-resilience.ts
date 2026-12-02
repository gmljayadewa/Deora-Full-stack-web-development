const TRANSIENT_DB_CODES = new Set([
  "ETIMEDOUT",
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "EAI_AGAIN",
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "08003",
  "08006",
  "57P01",
  "57P03",
]);

export function isTransientDbError(error: unknown, depth = 0): boolean {
  if (depth > 4 || typeof error !== "object" || error === null) {
    return false;
  }

  if (
    "code" in error &&
    typeof error.code === "string" &&
    TRANSIENT_DB_CODES.has(error.code)
  ) {
    return true;
  }

  if (
    "message" in error &&
    typeof error.message === "string" &&
    /connection terminated unexpectedly|connection terminated due to connection timeout|timeout exceeded when trying to connect/i.test(
      error.message,
    )
  ) {
    return true;
  }

  if ("cause" in error) {
    return isTransientDbError(error.cause, depth + 1);
  }

  return false;
}

export async function withDbReadRetry<T>(
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isTransientDbError(error)) {
      throw error;
    }

    console.warn("[Database] Temporary read failure. Retrying once.");

    await new Promise<void>((resolve) => {
      setTimeout(resolve, 500);
    });

    return operation();
  }
}

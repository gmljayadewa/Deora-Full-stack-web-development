import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";

// Store a shared Prisma Client reference across development hot reloads.
const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;

  // Fail fast when the required database configuration is missing.
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }

  // Limit database connections and configure connection lifecycle settings.
  const pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });

  // Log unexpected pool errors for troubleshooting.
  pool.on("error", (error) => {
    console.error("[Database Pool Error]", {
      name: error.name,
      message: error.message,
    });
  });

  // Initialize Prisma Client using the PostgreSQL driver adapter.
  const adapter = new PrismaPg(pool);

  return new PrismaClient({ adapter });
}

// Reuse an existing client when available.
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Prevent duplicate client creation during development hot reloads.
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

// Shared timeout settings for interactive database transactions.
export const TX_OPTIONS = {
  maxWait: 10_000,
  timeout: 20_000,
};

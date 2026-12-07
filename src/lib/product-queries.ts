import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import type { Product } from "./products";
import { withDbReadRetry } from "./db-resilience";

type DbProduct = Prisma.ProductGetPayload<{
  include: { category: true };
}>;

function toProduct(p: DbProduct): Product {
  return {
    id: p.id,
    name: p.name,
    category: p.category.name,
    price: Number(p.price),
    image: p.image ?? undefined,
    images: p.image ? [p.image] : [],
    description: p.description ?? undefined,
    ingredients: p.ingredients,
    usage: p.usage,
    safetyInformation: p.safetyInformation ?? undefined,
    storageInstructions: p.storageInstructions ?? undefined,
  };
}

export async function getProducts(): Promise<Product[]> {
  const rows = await withDbReadRetry(() =>
    prisma.product.findMany({
      where: { isActive: true },
      include: { category: true },
      orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
    }),
  );

  return rows.map(toProduct);
}

export async function getProductByIdFromDb(
  id: string,
): Promise<Product | undefined> {
  const row = await withDbReadRetry(() =>
    prisma.product.findFirst({
      where: { id, isActive: true },
      include: { category: true },
    }),
  );

  return row ? toProduct(row) : undefined;
}

export async function getRelatedProducts(
  id: string,
  limit = 4,
  category?: string,
): Promise<Product[]> {
  if (limit <= 0) return [];
  const sameCategory = category ? await withDbReadRetry(() =>
    prisma.product.findMany({
      where: { isActive: true, id: { not: id }, category: { name: category } },
      include: { category: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: limit,
    }),
  ) : [];
  if (sameCategory.length >= limit) return sameCategory.map(toProduct);

  const remaining = await withDbReadRetry(() =>
    prisma.product.findMany({
      where: {
        isActive: true,
        id: { notIn: [id, ...sameCategory.map(product => product.id)] },
      },
      include: { category: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: limit - sameCategory.length,
    }),
  );

  return [...sameCategory, ...remaining].map(toProduct);
}

export async function getCategoryNames(): Promise<string[]> {
  const rows = await withDbReadRetry(() =>
    prisma.category.findMany({
      where: {
        products: {
          some: { isActive: true },
        },
      },
      orderBy: { name: "asc" },
    }),
  );

  return rows.map((c) => c.name);
}

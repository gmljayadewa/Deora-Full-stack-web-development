import { prisma } from "@/lib/prisma";
import { withDbReadRetry } from "@/lib/db-resilience";
import { formatCompactProductContext } from "@/lib/ai/ai-product-context";

export async function getCatalogueProducts() {
  return withDbReadRetry(() => prisma.product.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    take: 100,
    select: { id: true, name: true, price: true, description: true, ingredients: true, usage: true, safetyInformation: true, storageInstructions: true, category: { select: { name: true } }, inventory: { select: { quantity: true } } },
  }));
}

export async function getProductContext(question = "", history = ""): Promise<string> {
  return formatCompactProductContext(await getCatalogueProducts(), question, history);
}

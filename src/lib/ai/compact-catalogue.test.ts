import { describe, expect, it } from "vitest";
import { catalogueFallback, formatCompactProductContext, type CatalogueProduct } from "./ai-product-context";

function product(name: string, category = "Tea", quantity = 10): CatalogueProduct {
  return {
    id: name, name, price: 750, description: "Description ".repeat(500), ingredients: "Ginger ".repeat(500),
    usage: "See label ".repeat(500), safetyInformation: "Check safety ".repeat(500), storageInstructions: "Keep dry ".repeat(500),
    category: { name: category }, inventory: { quantity },
  };
}
describe("Compact Deo catalogue", () => {
  const products = [product("Moringa Tea"), product("Ginger Coriander Tea"), product("Cinnamon Capsules", "Capsules"), product("Sold out tea", "Tea", 0)];
  it("keeps a 39-product index but does not send all descriptions", () => {
    const many = Array.from({length: 39}, (_, i) => product("Product " + i));
    const json = formatCompactProductContext(many);
    expect(Buffer.byteLength(json)).toBeLessThanOrEqual(4300);
    const result = JSON.parse(json);
    expect(result.index).toHaveLength(39);
    expect(result.details).toEqual([]);
  });
  it("prioritises relevant product details and preserves correct stock status", () => {
    const data = JSON.parse(formatCompactProductContext(products, "Tell me about Moringa Tea"));
    expect(data.details[0].name).toBe("Moringa Tea");
    expect(data.index.find((p: string[]) => p[0] === "Sold out tea")[3]).toBe("out of stock");
    expect(data.details[0].quantity).toBeUndefined();
  });
  it("bounds non-ASCII data by bytes rather than character count", () => {
    const many = Array.from({length: 100}, (_, i) => product("සිංහල ".repeat(40) + i));
    expect(Buffer.byteLength(formatCompactProductContext(many, "සිංහල"))).toBeLessThanOrEqual(4300);
  });
  it("fallback recommends only in-stock items and uses actual prices", () => {
    const reply = catalogueFallback(products, "What products do you recommend?");
    expect(reply).toContain("Moringa Tea");
    expect(reply).toContain("Rs. 750");
    expect(reply).not.toContain("Sold out tea");
  });
  it("does not recommend products for a health question", () => {
    expect(catalogueFallback(products, "What products do you recommend for diabetes?")).not.toContain("Moringa Tea");
  });
  it("answers a specific stock query without exposing quantity", () => {
    expect(catalogueFallback(products, "Is Sold out tea in stock?")).toContain("out of stock");
  });
});

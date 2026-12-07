import { describe, expect, it } from "vitest";
import { formatProductContext } from "./ai-product-context";

describe("Deo catalogue context", () => {
  const example = {
    id: "prod1", name: "Ginger Candy", price: 150, description: "Ginger sweet",
    ingredients: "Ginger", usage: "As directed", safetyInformation: "Check label",
    storageInstructions: "Keep dry", category: { name: "Others" }, inventory: { quantity: 3 },
  };
  it("includes current catalogue details without exposing exact stock", () => {
    const [p] = JSON.parse(formatProductContext([example]));
    expect(p).toMatchObject({ name: "Ginger Candy", price: "150", category: "Others", productPage: "/products/prod1", ingredients: "Ginger", usage: "As directed", safetyInformation: "Check label", storageInstructions: "Keep dry", stock: "in stock" });
    expect(p.quantity).toBeUndefined();
    expect(p.inventory).toBeUndefined();
  });
  it("treats zero and missing inventory as out of stock", () => {
    const items = JSON.parse(formatProductContext([{ ...example, inventory: {quantity: 0}}, {...example, inventory: null}]));
    expect(items.every((p: {stock: string}) => p.stock === "out of stock")).toBe(true);
  });
});

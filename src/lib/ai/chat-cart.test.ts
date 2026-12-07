import { describe, expect, it } from "vitest";
import { cartChoices, claimsCartMutation, isCartRequest } from "./chat-cart";
import type { CatalogueProduct } from "./ai-product-context";
const p = (id: string, name: string, quantity: number): CatalogueProduct => ({
  id, name, price: { toString: () => "100" }, description: null, ingredients: "", usage: "", safetyInformation: null, storageInstructions: null, category: { name: "Others" }, inventory: { quantity },
});
const catalogue = [p("a", "Ginger Candy 25g", 3), p("b", "Ginger Candy 50g", 5), p("c", "Other 25g", 0)];
describe("chat cart", () => {
  it("resolves a named product", () => expect(cartChoices(catalogue, [{ role: "user", content: "add Ginger Candy 25g to cart" }]).map(x => x.id)).toEqual(["a"]));
  it("resolves a size from recent dialogue", () => expect(cartChoices(catalogue, [{ role: "assistant", content: "Ginger Candy 25g or Ginger Candy 50g" }, { role: "user", content: "25g" }, { role: "assistant", content: "Ginger Candy 25g" }, { role: "user", content: "can you added it to the cart" }]).map(x => x.id)).toEqual(["a"]));
  it("never offers out-of-stock items", () => expect(cartChoices(catalogue, [{ role: "user", content: "add Other 25g to cart" }])).toEqual([]));
  it("does not invent product choices", () => expect(cartChoices(catalogue, [{ role: "user", content: "add to cart" }])).toEqual([]));
  it("identifies cart requests and false confirmations", () => {
    expect(isCartRequest("can you added it to the cart")).toBe(true);
    expect(claimsCartMutation("Your item has been added to your cart.")).toBe(true);
    expect(claimsCartMutation("Open the product and add it to your cart.")).toBe(false);
  });
});

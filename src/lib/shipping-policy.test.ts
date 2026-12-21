import { describe, it, expect } from "vitest";
import {
  calculateShippingQuote, confirmShippingOption, DISTRICTS_BY_PROVINCE,
  parseShippingItems, parseShippingRate, parseShippingSelection, provinceForDistrict,
  ShippingError, type ShippingRateInput,
} from "./shipping-policy";

const rate = (maxGrams: number, fee: number, overrides: Partial<ShippingRateInput> = {}): ShippingRateInput => ({
  district: "Kurunegala", method: "PRIVATE_COURIER", maxGrams, fee,
  packagingGrams: 100, cod: true, enabled: true, ...overrides,
});
const line = (weightGrams: number | null, quantity = 1, price = 200) => ({
  product: { id: "product-a", weightGrams, price }, quantity,
});

describe("Shipping zone and weight policy", () => {
  it("covers all 25 districts exactly once", () => {
    const districts = Object.values(DISTRICTS_BY_PROVINCE).flat();
    expect(districts).toHaveLength(25);
    expect(new Set(districts).size).toBe(25);
    expect(provinceForDistrict("Kurunegala")).toBe("North Western");
    expect(provinceForDistrict("Unknown")).toBeUndefined();
  });
  it("uses weight times quantity plus one packaging allowance", () => {
    const quote = calculateShippingQuote("Kurunegala", "COD", [
      line(200, 2, 200.25), { product: { id: "b", price: 100, weightGrams: 100 }, quantity: 1 },
    ], [rate(500, 200), rate(1000, 350)]);
    expect(quote.options).toEqual([{ method: "PRIVATE_COURIER", fee: 350, weightGrams: 600, maxGrams: 1000, totalCents: 85050 }]);
    expect(quote.subtotalCents).toBe(50050);
  });
  it("includes an exact boundary in the smaller band", () => {
    expect(calculateShippingQuote("Kurunegala", "BANK", [line(400)], [rate(500, 200), rate(1000, 350)]).options[0].fee).toBe(200);
  });
  it("does not quote disabled rates, other districts or overweight packages", () => {
    expect(calculateShippingQuote("Kurunegala", "BANK", [line(950)], [
      rate(1000, 200), rate(2000, 300, { enabled: false }), rate(2000, 300, { district: "Colombo" }),
    ]).options).toEqual([]);
  });
  it("filters COD eligibility without moving to the wrong weight band", () => {
    const rates = [rate(500, 200, { cod: false }), rate(1000, 350)];
    expect(calculateShippingQuote("Kurunegala", "COD", [line(400)], rates).options).toEqual([]);
    expect(calculateShippingQuote("Kurunegala", "BANK", [line(400)], rates).options[0].fee).toBe(200);
  });
  it("rejects missing weights rather than pricing them as zero", () => {
    expect(() => calculateShippingQuote("Kurunegala", "COD", [line(null)], [rate(1000, 350)])).toThrow(ShippingError);
  });
  it("offers distinct eligible delivery methods, including zero fees", () => {
    const options = calculateShippingQuote("Kurunegala", "BANK", [line(400)], [
      rate(500, 200), rate(500, 0, { method: "NORMAL_POST" }),
    ]).options;
    expect(options.map(o => o.fee)).toEqual([200, 0]);
  });
  it("rejects fee, weight and order-total changes before creating an order", () => {
    const quote = calculateShippingQuote("Kurunegala", "COD", [line(400)], [rate(500, 200)]);
    const selection = { district: "Kurunegala", method: "PRIVATE_COURIER" as const, expectedFee: 200, expectedWeightGrams: 500, expectedTotalCents: 40000 };
    expect(confirmShippingOption(quote, selection)).toEqual(quote.options[0]);
    for (const change of [{ expectedFee: 1 }, { expectedWeightGrams: 499 }, { expectedTotalCents: 39999 }]) {
      expect(() => confirmShippingOption(quote, { ...selection, ...change })).toThrow(ShippingError);
    }
  });
  it("rejects invalid rate configuration and duplicate cart quantities over the limit", () => {
    expect(parseShippingRate(rate(500, -1))).toBeNull();
    expect(parseShippingRate(rate(500, 200, { packagingGrams: 500 }))).toBeNull();
    expect(parseShippingRate(rate(500, 200, { district: "Invalid" }))).toBeNull();
    expect(parseShippingSelection({ district: "Kurunegala", method: "PRIVATE_COURIER", expectedFee: -1 })).toBeNull();
    expect(parseShippingItems([{ productId: "x", quantity: 60 }, { productId: "x", quantity: 40 }])).toBeNull();
    expect(parseShippingItems([{ productId: "x", quantity: 2 }, { productId: "x", quantity: 3 }])).toEqual([{ productId: "x", quantity: 5 }]);
  });
});

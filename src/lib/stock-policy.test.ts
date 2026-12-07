import { describe, expect, it } from "vitest";
import { isLowStock, isValidManualStock } from "./stock-policy";

describe("startup inventory policy", () => {
  it.each([0, 1, 4, 5, 30, 31, 100, 1_000_000])("accepts manual stock %s", (n) => {
    expect(isValidManualStock(n)).toBe(true);
  });
  it.each([-1, 1_000_001, 1.5, NaN, Infinity])("rejects manual stock %s", (n) => {
    expect(isValidManualStock(n)).toBe(false);
  });
  it.each([1, 2, 3, 4])("flags low stock %s", (n) => {
    expect(isLowStock(n)).toBe(true);
  });
  it.each([0, 5, 30, 100])("does not flag low stock %s", (n) => {
    expect(isLowStock(n)).toBe(false);
  });
});

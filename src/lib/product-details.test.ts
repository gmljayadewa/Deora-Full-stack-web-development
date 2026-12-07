import { describe, expect, it } from "vitest";
import { productDetailError } from "./product-details";
import { headers, legacyHeaders, parseProducts } from "./product-import";

const baseRow = ["one", "Product", "cap", "Capsules", "100", "Description", "Ingredients", "Usage", "", "true", "DEO-CAP-001"];
const csv = (head: string[], row: string[]) => [head, row].map(cells => cells.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(",")).join("\r\n");

describe("Product detail fields", () => {
  it("accepts Sinhala and multiline safety and storage text", () => {
    const safety = "අවවාද\nConsult a professional";
    const [row] = parseProducts(csv(headers, [...baseRow, safety, "Cool, dry place"]));
    expect(row.data.safetyInformation).toBe(safety);
    expect(row.data.storageInstructions).toBe("Cool, dry place");
  });
  it("does not overwrite new fields when an old CSV is imported", () => {
    const [row] = parseProducts(csv(legacyHeaders, baseRow));
    expect(row.data).not.toHaveProperty("safetyInformation");
    expect(row.data).not.toHaveProperty("storageInstructions");
  });
  it("allows explicit clearing of the two optional fields in new CSVs", () => {
    const [row] = parseProducts(csv(headers, [...baseRow, "", ""]));
    expect(row.data.safetyInformation).toBeNull();
    expect(row.data.storageInstructions).toBeNull();
  });
  it("rejects overlong values", () => {
    expect(productDetailError({description:"a".repeat(10001)})).toMatch(/description/);
    expect(() => parseProducts(csv(headers, [...baseRow, "a".repeat(5001), ""]))).toThrow(/safetyInformation/);
  });
  it("accepts maximum allowed lengths and omitted fields", () => {
    expect(productDetailError({description:"a".repeat(10000), safetyInformation:"a".repeat(5000)})).toBeNull();
    expect(productDetailError({})).toBeNull();
  });
  it("rejects non-text safety or storage values", () => {
    expect(productDetailError({safetyInformation:42})).toMatch(/must be text/);
  });
});

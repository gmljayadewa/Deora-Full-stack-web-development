import { describe, expect, it } from "vitest";
import { headers, parseProducts, validateProductImportRows } from "./product-import";

const row = (id: string, sku: string, name = "Product", categoryId = "cap") =>
  [id, name, categoryId, "Capsules", "100", "", "", "", "", "true", sku, "", ""].join(",");
const csv = (...rows: string[]) => [headers.join(","), ...rows].join("\n");
const existing = [
  { id: "one", sku: "DEO-CAP-001", name: "First", categoryId: "cap" },
  { id: "two", sku: "DEO-CAP-002", name: "Second", categoryId: "cap" },
];
const categories = [{ id: "cap", name: "Capsules" }, { id: "tea", name: "Tea" }];

describe("Automatic product SKU CSV import", () => {
  it("accepts multiple new rows with blank SKU and ID", () => {
    const rows = parseProducts(csv(row("", "", "New A"), row("", "", "New B")));
    expect(rows).toHaveLength(2);
    expect(rows[0].sku).toBe("");
    expect(rows[0].data).not.toHaveProperty("sku");
    expect(() => validateProductImportRows(rows, existing, categories, "add")).not.toThrow();
  });
  it("rejects a manually entered new SKU", () => {
    expect(() => parseProducts(csv(row("", "DEO-CAP-003")))).toThrow(/blank/);
  });
  it("requires the original SKU for an existing ID", () => {
    expect(() => parseProducts(csv(row("one", "")))).toThrow(/original SKU/);
  });
  it("never puts an existing SKU into the update payload", () => {
    const rows = parseProducts(csv(row("one", "DEO-CAP-001", "First")));
    expect(rows[0].data).not.toHaveProperty("sku");
    expect(() => validateProductImportRows(rows, existing, categories, "update")).not.toThrow();
  });
  it("rejects another product's SKU rather than updating the wrong product", () => {
    const rows = parseProducts(csv(row("one", "DEO-CAP-002", "First")));
    expect(() => validateProductImportRows(rows, existing, categories, "both")).toThrow(/SKU does not match/);
  });
  it("rejects changing the category of an existing product", () => {
    const rows = parseProducts(csv(row("one", "DEO-CAP-001", "First", "tea")));
    expect(() => validateProductImportRows(rows, existing, categories, "update")).toThrow(/category cannot be changed/);
  });
  it("rejects duplicate existing SKU rows", () => {
    expect(() => parseProducts(csv(row("one", "DEO-CAP-001", "First"), row("two", "DEO-CAP-001", "Second")))).toThrow(/Duplicate SKU/);
  });
  it("rejects unsupported category for a new SKU", () => {
    const rows = parseProducts(csv(row("", "", "New", "unknown")));
    expect(() => validateProductImportRows(rows, existing, [...categories, { id: "unknown", name: "Other" }], "add")).toThrow(/Unknown SKU category/);
  });
});

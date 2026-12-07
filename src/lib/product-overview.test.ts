import { describe, expect, it } from "vitest";
import { getProductOverview } from "./product-overview";

describe("product hero overview", () => {
  it("uses the about section and explicitly provided pack size", () => {
    expect(getProductOverview(
      "# Product\n\n*Tagline*\n\n### About the Product\n\nA traditional botanical in capsule form.\n\n### Benefits\nOther text.",
      "- **Main ingredient:** Root powder\n- **Pack size:** 30 capsules",
    )).toEqual({ summary: "A traditional botanical in capsule form.", packSize: "30 capsules" });
  });
  it("uses plain descriptions and omits unspecified pack sizes", () => {
    expect(getProductOverview("A spice blend.", "Spices")).toEqual({ summary: "A spice blend.", packSize: undefined });
  });
  it("keeps summaries compact", () => {
    expect(getProductOverview("A very long paragraph ".repeat(40)).summary.length).toBeLessThanOrEqual(241);
  });
  it("does not invent missing details", () => {
    expect(getProductOverview()).toEqual({ summary: "", packSize: undefined });
  });
});

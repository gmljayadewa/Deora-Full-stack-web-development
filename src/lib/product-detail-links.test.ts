import { describe, expect, it } from "vitest";
import { splitProductDetailLinks } from "./product-detail-links";

describe("product detail reference links", () => {
  it("links standalone scientific references", () => {
    const url = "https://pubmed.ncbi.nlm.nih.gov/34559859/";
    expect(splitProductDetailLinks(url)).toEqual([{ kind: "link", text: url, href: url }]);
  });
  it("preserves words and punctuation around a link", () => {
    expect(splitProductDetailLinks("See (https://example.com/study).")).toEqual([
      { kind: "text", text: "See (" },
      { kind: "link", text: "https://example.com/study", href: "https://example.com/study" },
      { kind: "text", text: ")." },
    ]);
  });
  it("keeps balanced parentheses and query strings", () => {
    const url = "https://example.com/study(1)?a=1&b=2";
    expect(splitProductDetailLinks(url)).toEqual([{ kind: "link", text: url, href: url }]);
  });
  it("links multiple references without losing text", () => {
    const text = "https://example.com/a and http://example.org/b";
    const parts = splitProductDetailLinks(text);
    expect(parts.filter(p => p.kind === "link")).toHaveLength(2);
    expect(parts.map(p => p.text).join("")).toBe(text);
  });
  it("does not interpret executable schemes or arbitrary HTML", () => {
    const text = "<script>alert(1)</script> javascript:alert(1) data:text/html,hello";
    expect(splitProductDetailLinks(text)).toEqual([{ kind: "text", text }]);
  });
  it("rejects URLs containing credentials and backslashes", () => {
    for (const text of ["https://user:secret@example.com", "https://example.com\\evil"]) {
      expect(splitProductDetailLinks(text)).toEqual([{ kind: "text", text }]);
    }
  });
});

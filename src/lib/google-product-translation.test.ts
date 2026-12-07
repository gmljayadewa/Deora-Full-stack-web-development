import { describe, expect, it, vi } from "vitest";
import { decodeTranslationText, sourceHash, splitTranslationText, translateWithGoogle } from "./google-product-translation";
import { isDetailKey, isTranslationLanguage } from "./product-translation-fields";

describe("Google product translation", () => {
  it("accepts only Sinhala and Tamil targets", () => {
    expect(isTranslationLanguage("si")).toBe(true);
    expect(isTranslationLanguage("ta")).toBe(true);
    expect(isTranslationLanguage("en")).toBe(false);
    expect(isTranslationLanguage("arbitrary")).toBe(false);
  });
  it("accepts only the five product sections", () => {
    expect(isDetailKey("safetyInformation")).toBe(true);
    expect(isDetailKey("userId")).toBe(false);
    expect(isDetailKey("__proto__")).toBe(false);
  });
  it("changes the cache key when the source changes", () => {
    expect(sourceHash("Read the label")).toBe(sourceHash("Read the label"));
    expect(sourceHash("Read the label")).not.toBe(sourceHash("Do not use"));
  });
  it("keeps short source text together", () => {
    expect(splitTranslationText("Heading\n\nParagraph")).toEqual([{ text: "Heading\n\nParagraph", separator: "" }]);
  });
  it("bounds every chunk and preserves original whitespace", () => {
    const text = ("Lorem ipsum dolor sit amet.\n\n").repeat(300);
    const parts = splitTranslationText(text);
    expect(parts.every(part => part.text.length <= 4500)).toBe(true);
    expect(parts.map(part => part.text + part.separator).join("")).toBe(text);
  });
  it("does not split surrogate pairs", () => {
    const text = "a".repeat(4499) + "🌿" + "a".repeat(100);
    const parts = splitTranslationText(text);
    expect(parts[0].text.length).toBe(4499);
    expect(parts.map(part => part.text + part.separator).join("")).toBe(text);
  });
  it("decodes escaped text once", () => {
    expect(decodeTranslationText("A &amp; B &#39; &quot; &amp;lt;")).toBe("A & B ' \" &lt;");
  });
  it("rejects invalid Unicode references without throwing", () => {
    expect(decodeTranslationText("&#x110000; &#55296; &#0;")).toBe("&#x110000; &#55296; &#0;");
  });
});


describe("Google API adapter (mocked)", () => {
  it("sends only the source text and requested language to Google", async () => {
    const fetchMock = vi.fn(async (url: string, options: RequestInit) => {
      expect(url).toBe("https://translation.googleapis.com/language/translate/v2");
      const body = JSON.parse(String(options.body));
      expect(body).toEqual({ q: ["A & B"], source: "en", target: "si", format: "text", model: "nmt" });
      expect(options.headers).toEqual({ "Content-Type": "application/json", "x-goog-api-key": "test-key" });
      return Response.json({ data: { translations: [{ translatedText: "A &amp; B" }] } });
    });
    vi.stubGlobal("fetch", fetchMock);
    try {
      expect(await translateWithGoogle("A & B", "si", "test-key")).toBe("A & B");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally { vi.unstubAllGlobals(); }
  });
  it("rejects incomplete upstream results", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ data: { translations: [] } }));
    try { await expect(translateWithGoogle("test", "ta", "test-key")).rejects.toThrow(/Incomplete/); }
    finally { vi.unstubAllGlobals(); }
  });
  it("handles provider errors without leaking the API key", async () => {
    vi.stubGlobal("fetch", async () => new Response("secret test-key", { status: 403 }));
    try { await expect(translateWithGoogle("test", "ta", "test-key")).rejects.toThrow(/^Translation provider unavailable$/); }
    finally { vi.unstubAllGlobals(); }
  });
});

import { describe, expect, it } from "vitest";
import { isGoogleTranslationEnabled } from "./google-translation-enabled";

describe("Google translation opt-in", () => {
  it("defaults to disabled without configuration", () => {
    expect(isGoogleTranslationEnabled("", "")).toBe(false);
  });
  it("never enables paid requests from a key alone", () => {
    expect(isGoogleTranslationEnabled("", "test-key")).toBe(false);
    expect(isGoogleTranslationEnabled("false", "test-key")).toBe(false);
  });
  it("requires a non-empty key even when opted in", () => {
    expect(isGoogleTranslationEnabled("true", "")).toBe(false);
    expect(isGoogleTranslationEnabled("true", "   ")).toBe(false);
  });
  it("enables only with explicit opt-in and a key", () => {
    expect(isGoogleTranslationEnabled("true", "test-key")).toBe(true);
  });
});

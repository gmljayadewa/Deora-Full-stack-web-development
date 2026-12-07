import { createHash } from "node:crypto";
import type { TranslationLanguage } from "./product-translation-fields";

export function sourceHash(text: string): string {
  return createHash("sha256").update("google-nmt-v1\0").update(text).digest("hex");
}

// Make bounded requests without splitting Unicode surrogate pairs. Prefer a
// paragraph boundary, then a word boundary. Restore the original whitespace
// between chunks instead of asking the translation service to translate it.
export function splitTranslationText(text: string): { text: string; separator: string }[] {
  const parts: {text: string; separator: string}[] = [];
  let remaining = text;
  while (remaining.length > 4500) {
    let end = 4500;
    const prefix = remaining.slice(0, end);
    const paragraph = prefix.lastIndexOf("\n\n");
    const word = Math.max(prefix.lastIndexOf(" "), prefix.lastIndexOf("\n"), prefix.lastIndexOf("\t"));
    if (paragraph > 2000) end = paragraph;
    else if (word > 2000) end = word;
    else if (/^[\uDC00-\uDFFF]$/.test(remaining[end])) end--;
    const next = remaining.slice(end);
    const separator = next.match(/^\s+/)?.[0] ?? "";
    parts.push({ text: remaining.slice(0, end), separator });
    remaining = next.slice(separator.length);
  }
  if (remaining) parts.push({ text: remaining, separator: "" });
  return parts;
}

export function decodeTranslationText(text: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos|nbsp);/gi, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const number = entity[1]?.toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return number > 0 && number <= 0x10ffff && !(number >= 0xd800 && number <= 0xdfff) ? String.fromCodePoint(number) : match;
    }
    return named[entity.toLowerCase()] ?? match;
  });
}

export async function translateWithGoogle(text: string, target: TranslationLanguage, apiKey: string): Promise<string> {
  const parts = splitTranslationText(text);
  if (!parts.length) return "";
  const response = await fetch("https://translation.googleapis.com/language/translate/v2", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({ q: parts.map(part => part.text), source: "en", target, format: "text", model: "nmt" }),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error("Translation provider unavailable");
  const data: unknown = await response.json();
  const translations = (data as { data?: { translations?: { translatedText?: unknown }[] } })?.data?.translations;
  if (!Array.isArray(translations) || translations.length !== parts.length ||
      translations.some(item => typeof item?.translatedText !== "string" || !item.translatedText.trim())) {
    throw new Error("Incomplete translation response");
  }
  const result = translations.map((item, i) => decodeTranslationText(item.translatedText as string) + parts[i].separator).join("");
  if (result.length > 60000) throw new Error("Translation response too large");
  return result;
}

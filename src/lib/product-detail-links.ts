// Treat product text as plain text. Only validated absolute HTTP(S) URLs become links.
export type ProductDetailTextPart =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

function safeHttpHref(value: string): string | null {
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") ||
        !url.hostname || url.username || url.password || value.includes("\\") ||
        Array.from(value).some(ch => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127)) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function splitProductDetailLinks(value: string): ProductDetailTextPart[] {
  const parts: ProductDetailTextPart[] = [];
  let cursor = 0;
  const pattern = /https?:\/\/[^\s<>"']+/gi;
  for (const match of value.matchAll(pattern)) {
    const index = match.index!;
    let text = match[0];
    // Preserve punctuation outside a URL, without stripping balanced URL parentheses.
    text = text.replace(/[.,;:!?]+$/, "");
    while (text.endsWith(")") && text.split(")").length > text.split("(").length) {
      text = text.slice(0, -1).replace(/[.,;:!?]+$/, "");
    }
    const href = safeHttpHref(text);
    if (!href) continue;
    if (index > cursor) parts.push({ kind: "text", text: value.slice(cursor, index) });
    parts.push({ kind: "link", text, href });
    cursor = index + text.length;
  }
  if (cursor < value.length) parts.push({ kind: "text", text: value.slice(cursor) });
  return parts;
}

// Use only catalog-authored information. Never infer a package size or health benefit.
export function getProductOverview(description?: string, ingredients?: string) {
  const lines = (description ?? "").replace(/\r\n?/g, "\n").split("\n");
  const aboutIndex = lines.findIndex(line => /^#{1,6}\s+About\s+(?:(?:this|the)\s+)?Product\s*$/i.test(line.trim()));
  const content = aboutIndex >= 0 ? lines.slice(aboutIndex + 1) : lines;
  const paragraphs: string[] = [];
  for (const line of content) {
    const value = line.trim();
    if (!value) continue;
    if (/^#{1,6}\s/.test(value)) {
      if (aboutIndex >= 0 || paragraphs.length) break;
      continue;
    }
    if (/^(?:[-*•]\s|\*[^*]|https?:\/\/)/i.test(value)) continue;
    paragraphs.push(value.replace(/\*\*/g, ""));
    if (paragraphs.join(" ").length >= 240) break;
  }
  const full = paragraphs.join(" ");
  const cutoff = 240;
  let summary = full;
  if (full.length > cutoff) {
    const leading = full.slice(0, cutoff);
    const sentenceEnd = Math.max(leading.lastIndexOf(". "), leading.lastIndexOf("! "), leading.lastIndexOf("? "));
    if (sentenceEnd >= 70) summary = leading.slice(0, sentenceEnd + 1);
    else {
      const space = leading.lastIndexOf(" ");
      summary = leading.slice(0, space > 0 ? space : cutoff).trimEnd() + "…";
    }
  }
  const packSize = (ingredients ?? "").split(/\r?\n/).map(line =>
    line.trim().match(/^(?:[-•]\s*)?(?:\*\*)?Pack size:(?:\*\*)?\s*(.+)$/i)?.[1]?.trim()
  ).find(Boolean);
  return { summary, packSize };
}

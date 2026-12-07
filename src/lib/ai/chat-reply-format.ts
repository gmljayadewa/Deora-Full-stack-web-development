// Convert Markdown tables (if the model produces one anyway) into narrow-chat friendly bullets.
function cells(line: string): string[] {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|") && !value.endsWith("\\|")) value = value.slice(0, -1);
  return value.split(/(?<!\\)\|/).map(cell => cell.trim().replace(/\\\|/g, "|"));
}

export function formatChatReply(reply: string): string {
  const lines = reply.replace(/\r\n/g, "\n").split("\n");
  const result: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const header = cells(lines[i]);
    const next = lines[i + 1];
    const divider = next === undefined ? [] : cells(next);
    if (!lines[i].includes("|") || header.length < 2 || divider.length !== header.length ||
        !divider.every(cell => /^:?-{2,}:?$/.test(cell))) {
      result.push(lines[i]);
      continue;
    }

    const rows: string[] = [];
    let j = i + 2;
    while (j < lines.length && lines[j].includes("|")) {
      const row = cells(lines[j]);
      if (row.length !== header.length || row.every(cell => !cell)) break;
      const first = row[0] || header[0];
      const others = row.slice(1).map((cell, index) => {
        if (!cell) return "";
        const label = header[index + 1].replace(/\*\*/g, "").trim();
        if (/^(price(?:\s*\(.*\))?|category)$/i.test(label)) return cell;
        return label ? label + ": " + cell : cell;
      }).filter(Boolean);
      rows.push("- " + [first, ...others].join(" — "));
      j++;
    }
    if (!rows.length) {
      result.push(lines[i]);
      continue;
    }
    result.push(...rows);
    i = j - 1;
  }
  return result.join("\n").trim();
}

import { NextResponse } from "next/server";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
export async function publicForm(req: Request, key: string) {
  if (!rateLimit(`${key}:${getClientIp(req)}`, 5, 600000))
    return NextResponse.json(
      { message: "Please try again later" },
      { status: 429 },
    );
  const reader = req.body?.getReader();
  if (!reader)
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  let size = 0;
  const decoder = new TextDecoder();
  let raw = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return NextResponse.json(
          { message: "Request too large" },
          { status: 413 },
        );
      }
      raw += decoder.decode(value, { stream: true });
    }
    const b: unknown = JSON.parse(raw + decoder.decode());
    if (b && typeof b === "object" && !Array.isArray(b))
      return b as Record<string, unknown>;
  } catch {}
  return NextResponse.json({ message: "Invalid request" }, { status: 400 });
}
export function field(v: unknown, min: number, max: number) {
  return typeof v === "string" &&
    v.trim().length >= min &&
    v.trim().length <= max
    ? v.trim()
    : null;
}
export function emailField(v: unknown) {
  const s = field(v, 3, 254)?.toLowerCase();
  return s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null;
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cartChoices, claimsCartMutation, isCartRequest } from "@/lib/ai/chat-cart";
import OpenAI from "openai";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { getCatalogueProducts } from "@/lib/ai/products";
import { catalogueFallback, catalogueTasteReply, formatCompactProductContext } from "@/lib/ai/ai-product-context";
import { rateLimit } from "@/lib/rate-limit";
import { formatChatReply } from "@/lib/ai/chat-reply-format";

type ChatMessage = { role: "user" | "assistant"; content: string };
function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0;
}

function createClient() {
  return new OpenAI({ apiKey: process.env.AI_API_KEY, baseURL: process.env.AI_BASE_URL, timeout: 20_000, maxRetries: 0 });
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    if (!rateLimit(`chat:${ip}`)) return NextResponse.json({ error: "Too many messages. Please wait a minute." }, { status: 429 });
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 16000) return NextResponse.json({ error: "Request too large" }, { status: 413 });
    let body;
    try { body = JSON.parse(raw); }
    catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }
    const messages = body?.messages;
    if (!Array.isArray(messages) || messages.length === 0) return NextResponse.json({ error: "messages is required" }, { status: 400 });
    const clean = messages.filter(isChatMessage).map((m: ChatMessage) => ({ role: m.role, content: m.content.slice(0, 500) })).slice(-4);
    if (clean.length === 0 || clean[clean.length - 1].role !== "user") return NextResponse.json({ error: "Last message must be from the user" }, { status: 400 });

    const question = clean[clean.length - 1].content;
    const history = clean.slice(0, -1).filter(m => m.role === "user").map(m => m.content).join(" ");
    const products = await getCatalogueProducts();
    if (isCartRequest(question)) {
      const options = /\b(add|added|put|include|want|buy|can you|please)\b|දාන්න|එකතු/i.test(question) ? cartChoices(products, clean) : [];
      return NextResponse.json({
        reply: options.length ? "Choose Add to Cart below to add one item." : "You can view your cart, or tell me the exact product name to add.",
        cartOptions: options,
        source: "catalogue",
      });
    }
    const taste = catalogueTasteReply(products, question);
    if (taste) return NextResponse.json({ reply: taste, source: "catalogue" });
    const fallback = () => NextResponse.json({ reply: catalogueFallback(products, question), source: "catalogue" });
    if (!process.env.AI_API_KEY) {
      console.warn("[Chat] AI key missing; using catalogue fallback.");
      return fallback();
    }

    const system = (await buildSystemPrompt(formatCompactProductContext(products, question, history))) + "\nYou cannot modify carts, orders or payments. Never claim an item was added, removed or updated. Tell the customer to use the Add to Cart button.";
    const payload = {
      model: process.env.AI_MODEL ?? "gpt-4o-mini",
      temperature: 0.3,
      max_tokens: 400,
      messages: [{ role: "system" as const, content: system }, ...clean],
    };
    // Limit the actual serialized request, including history and JSON escaping.
    const size = Buffer.byteLength(JSON.stringify(payload), "utf8");
    if (size > 8500) {
      console.warn("[Chat] Bounded request exceeded byte budget; using catalogue fallback.");
      return fallback();
    }
    try {
      const completion = await createClient().chat.completions.create(payload);
      const reply = formatChatReply(completion.choices[0]?.message.content ?? "");
      if (claimsCartMutation(reply)) return NextResponse.json({ reply: "Nothing has been changed in your cart. Tell me which product you want to add to your cart, or use the Shop.", source: "catalogue" });
      return reply ? NextResponse.json({ reply, source: "ai" }) : fallback();
    } catch (err: unknown) {
      const status = err instanceof OpenAI.APIError ? err.status : undefined;
      // Never log credentials, prompts, catalogue content or user messages.
      console.warn("[Chat] Provider unavailable:", status ?? "connection/timeout", "request bytes:", size);
      return fallback();
    }
  } catch {
    console.error("[Chat] Catalogue request failed.");
    return NextResponse.json({ error: "Product information is temporarily unavailable." }, { status: 503 });
  }
}

// Read-only checkout-independent availability check for an explicitly clicked cart button.
export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!rateLimit(`chat-cart:${ip}`, 20)) return NextResponse.json({ error: "Please wait a moment and try again." }, { status: 429 });
  const url = new URL(req.url);
  const id = url.searchParams.get("cartProductId");
  const quantity = Number(url.searchParams.get("quantity"));
  if (!id || id.length > 200 || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
    return NextResponse.json({ error: "Invalid product or quantity." }, { status: 400 });
  }
  try {
    const p = await prisma.product.findFirst({
      where: { id, isActive: true },
      select: { id: true, name: true, price: true, image: true, category: { select: { name: true } }, inventory: { select: { quantity: true } } },
    });
    if (!p || (p.inventory?.quantity ?? 0) < quantity) return NextResponse.json({ error: "Not enough stock available for your cart." }, { status: 409 });
    const price = Number(p.price);
    if (!Number.isFinite(price) || price <= 0) return NextResponse.json({ error: "Product price is unavailable." }, { status: 409 });
    return NextResponse.json({ product: { id: p.id, name: p.name, price, image: p.image ?? undefined, category: p.category.name } }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Unable to check product availability." }, { status: 503 });
  }
}

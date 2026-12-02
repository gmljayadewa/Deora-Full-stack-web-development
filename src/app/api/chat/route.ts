import { NextResponse } from "next/server";
import OpenAI from "openai";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { rateLimit } from "@/lib/rate-limit";

type ChatMessage = { role: "user" | "assistant"; content: string };
function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim().length > 0;
}

function createClient() { return new OpenAI({
  apiKey: process.env.AI_API_KEY,
  baseURL: process.env.AI_BASE_URL,
  timeout: 30_000,
  maxRetries: 0,
}); }

export async function POST(req: Request) {
  try {
    // 1. Rate limit
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    if (!rateLimit(`chat:${ip}`)) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a minute." },
        { status: 429 }
      );
    }

    // 2. Check the key exists
    if (!process.env.AI_API_KEY) {
      console.error("AI_API_KEY is missing");
      return NextResponse.json({ error: "Chat is not configured." }, { status: 500 });
    }

    // 3. Read and validate the body
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 16000) return NextResponse.json({error:"Request too large"},{status:413});
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const messages = body?.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "messages is required" }, { status: 400 });
    }

    // 4. Clean messages: only user/assistant, text only, limited length
    const clean = messages.filter(isChatMessage).map((m: ChatMessage) => ({ role: m.role, content: m.content.slice(0, 500) })).slice(-10);

    if (clean.length === 0 || clean[clean.length - 1].role !== "user") {
      return NextResponse.json({ error: "Last message must be from the user" }, { status: 400 });
    }

    // 5. Call the AI
    const completion = await createClient().chat.completions.create({
      model: process.env.AI_MODEL ?? "gpt-4o-mini",
      temperature: 0.3,
      max_tokens: 1000, // limits answer length and cost
      messages: [{ role: "system", content: await buildSystemPrompt() }, ...clean],
    });

    return NextResponse.json({
      reply: completion.choices[0].message.content ?? "Sorry, I have no answer.",
    });
  } catch (err: unknown) {
    const status = err instanceof OpenAI.APIError ? err.status : undefined;
    console.error("Chat error:", status);
    return NextResponse.json(
      {
        error:
          "Something went wrong. Please try again.",
      },
      { status: status === 429 ? 429 : 500 }
    );
  }
}
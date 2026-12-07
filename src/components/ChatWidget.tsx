"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import type { CartOption } from "@/lib/ai/chat-cart";
import type { Product } from "@/lib/products";

type Message = {
  role: "user" | "assistant";
  content: string;
  cartOptions?: CartOption[];
  cartLink?: boolean;
};

const BOT_AVATAR = "/deo-avatar.svg";
const USER_AVATAR = "/user-avatar.svg";

function Avatar({ src, alt }: { src: string; alt: string }) {
  const isBot = src === BOT_AVATAR;

  return (
    <Image
      src={src}
      alt={alt}
      width={40}
      height={40}
      unoptimized
      className={`shrink-0 rounded-full ${
        isBot
          ? "h-10 w-10 bg-green-50 object-contain p-1"
          : "h-8 w-8 object-cover"
      }`}
    />
  );
}

// Safely format AI responses without injecting HTML.
function FormattedMessage({ content }: { content: string }) {
  return (
    <div className="space-y-1.5 leading-relaxed">
      {content.split("\n").map((line, index) => {
        const trimmed = line.trim();

        if (!trimmed) {
          return <div key={index} className="h-1.5" />;
        }

        const isBullet = /^[-*]\s/.test(trimmed);

        const text = isBullet ? trimmed.replace(/^[-*]\s/, "") : trimmed;

        return (
          <div key={index} className={isBullet ? "flex items-start gap-2" : ""}>
            {isBullet && <span className="shrink-0 text-green-700">•</span>}

            <span className="min-w-0 wrap-break-word">
              {text.split(/(\*\*.*?\*\*)/g).map((part, i) =>
                part.startsWith("**") &&
                part.endsWith("**") &&
                part.length > 4 ? (
                  <strong key={i} className="font-semibold text-green-800">
                    {part.slice(2, -2)}
                  </strong>
                ) : (
                  <span key={i}>{part}</span>
                ),
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function ChatWidget() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! 🌿 I'm Deo, your Deora shopping assistant.\n\nI can help you explore our herbal products, prices, ingredients, and availability.\n\nHow can I help you today?",
    },
  ]);

  const { addItem, items, ready } = useCart();
  const [cartBusy, setCartBusy] = useState(false);
  const [usedOptions, setUsedOptions] = useState<Record<string, boolean>>({});
  const cartLock = useRef(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  // Automatically scroll to the latest message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [messages, loading]);

  async function addFromChat(option: CartOption, key: string) {
    if (!ready || loading || sendingRef.current || cartLock.current || usedOptions[key]) return;
    cartLock.current = true;
    setCartBusy(true);
    try {
      const quantity = (items.find(item => item.product.id === option.id)?.quantity ?? 0) + 1;
      const res = await fetch("/api/chat?cartProductId=" + encodeURIComponent(option.id) + "&quantity=" + quantity, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (!res.ok) {
        const message = res.status === 409 ? "There isn't enough stock for your cart." : "I couldn't check availability. Please try again.";
        setMessages(prev => [...prev, { role: "assistant", content: message }]);
        return;
      }
      const data: { product?: Product } = await res.json();
      const p = data.product;
      if (!p || p.id !== option.id || typeof p.name !== "string" || !Number.isFinite(p.price) || p.price <= 0) throw new Error("Invalid product");
      if (p.price !== option.price) {
        setMessages(prev => [...prev, { role: "assistant", content: "The price has changed. Please confirm the current price below.", cartOptions: [{ id: p.id, name: p.name, price: p.price }] }]);
        setUsedOptions(prev => ({ ...prev, [key]: true }));
        return;
      }
      addItem(p, 1);
      setUsedOptions(prev => ({ ...prev, [key]: true }));
      setMessages(prev => [...prev, { role: "assistant", content: "Added 1 × " + p.name + " to your cart.", cartLink: true }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: "I couldn't add that item. Please try again." }]);
    } finally {
      cartLock.current = false;
      setCartBusy(false);
    }
  }

  async function sendMessage(question = input) {
    const text = question.trim();

    if (!text || text.length > 500 || loading || sendingRef.current || cartLock.current) {
      return;
    }

    sendingRef.current = true;

    const newMessages: Message[] = [
      ...messages,
      {
        role: "user",
        content: text,
      },
    ];

    setMessages(newMessages);
    setInput("");
    setLoading(true);

    const controller = new AbortController();

    const timer = setTimeout(() => {
      controller.abort();
    }, 40_000);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: newMessages.slice(-10),
        }),
        signal: controller.signal,
      });

      let reply: string;
      let cartOptions: CartOption[] | undefined;

      if (res.ok) {
        const data: unknown = await res.json();

        if (
          typeof data === "object" &&
          data !== null &&
          "reply" in data &&
          typeof data.reply === "string" &&
          data.reply.trim()
        ) {
          reply = data.reply;
          if ("cartOptions" in data && Array.isArray(data.cartOptions)) {
            cartOptions = data.cartOptions.filter((p: unknown): p is CartOption => {
              if (!p || typeof p !== "object") return false;
              const v = p as Record<string, unknown>;
              return typeof v.id === "string" && typeof v.name === "string" && typeof v.price === "number" && Number.isFinite(v.price) && v.price > 0;
            }).slice(0, 3);
          }
        } else {
          reply = "Sorry, I couldn't generate a response. Please try again.";
        }
      } else if (res.status === 429) {
        reply =
          "You're sending messages too quickly. Please wait a minute and try again.";
      } else if (res.status === 503) {
        reply = "I'm a little busy right now. Please try again in a moment.";
      } else {
        reply = "Sorry, something went wrong. Please try again.";
      }

      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content: reply,
          cartOptions,
          cartLink: cartOptions !== undefined,
        },
      ]);
    } catch (error: unknown) {
      const timedOut = error instanceof Error && error.name === "AbortError";

      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content: timedOut
            ? "Sorry, my response is taking longer than expected. Please try again."
            : "I couldn't connect right now. Please check your internet connection and try again.",
        },
      ]);
    } finally {
      clearTimeout(timer);
      sendingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex h-125 max-h-[calc(100dvh-9rem)] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-green-100 bg-white shadow-lg">
      {/* Chat header */}
      <div className="flex items-center gap-3 bg-green-800 px-4 py-4 text-white">
        <Avatar src={BOT_AVATAR} alt="Deo" />

        <div className="min-w-0 flex-1">
          <p className="text-base font-semibold">Deo</p>

          <p className="text-xs text-green-100">
            Your Deora Shopping Assistant
          </p>
        </div>
      </div>

      {/* Chat messages */}
      <div
        role="log"
        aria-label="Chat conversation"
        aria-live="polite"
        className="flex-1 space-y-4 overflow-y-auto bg-gray-50 px-3 py-4 sm:px-4"
      >
        {messages.map((message, index) => {
          const isUser = message.role === "user";

          return (
            <div
              key={index}
              className={`flex items-start gap-2 ${
                isUser ? "flex-row-reverse" : "flex-row"
              }`}
            >
              <Avatar
                src={isUser ? USER_AVATAR : BOT_AVATAR}
                alt={isUser ? "You" : "Deo"}
              />

              <div
                className={`min-w-0 max-w-[85%] rounded-2xl px-3.5 py-3 text-sm wrap-break-word ${
                  isUser
                    ? "rounded-tr-sm bg-green-700 text-white"
                    : "rounded-tl-sm border border-gray-100 bg-white text-gray-800 shadow-sm"
                }`}
              >
                {isUser ? (
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {message.content}
                  </p>
                ) : (
                  <>
                    <FormattedMessage content={message.content} />
                    {message.cartOptions?.map(option => {
                      const key = index + ":" + option.id;
                      return <div key={key} className="mt-2 rounded-lg border border-green-100 p-2">
                        <p className="font-semibold">{option.name}</p>
                        <p className="text-xs">Rs. {option.price.toLocaleString("en-LK")}</p>
                        <button type="button" disabled={!ready || loading || cartBusy || usedOptions[key]} onClick={() => void addFromChat(option, key)} className="mt-2 w-full rounded-md bg-green-800 px-2 py-2 text-xs font-semibold text-white disabled:opacity-50">{usedOptions[key] ? "Selected" : cartBusy ? "Checking..." : "Add to Cart"}</button>
                      </div>;
                    })}
                    {message.cartLink && <Link href="/cart" className="mt-2 inline-block text-sm font-medium text-green-800 underline">View Cart</Link>}
                  </>
                )}
              </div>
            </div>
          );
        })}

        {/* Loading indicator */}
        {loading && (
          <div className="flex items-center gap-2">
            <Avatar src={BOT_AVATAR} alt="Deo" />

            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-sm"
            >
              <div aria-hidden="true" className="flex gap-1">
                <span className="h-2 w-2 animate-bounce rounded-full bg-green-600 motion-reduce:animate-none" />

                <span className="h-2 w-2 animate-bounce rounded-full bg-green-600 [animation-delay:150ms] motion-reduce:animate-none" />

                <span className="h-2 w-2 animate-bounce rounded-full bg-green-600 [animation-delay:300ms] motion-reduce:animate-none" />
              </div>

              <span className="text-xs text-gray-500">Deo is thinking...</span>
            </div>
          </div>
        )}

        {messages.length===1 && <div className="space-y-2"><p className="text-xs text-gray-600">Suggested questions</p>{["What products do you recommend?","What are your delivery charges?","How can I place an order?"].map(question=><button key={question} type="button" disabled={loading} onClick={()=>void sendMessage(question)} className="block w-full rounded-md border border-green-200 bg-white p-2 text-left text-sm text-green-900 hover:bg-green-50">{question}</button>)}</div>}
        <div ref={bottomRef} />
      </div>

      {/* Message input */}
      <div className="border-t border-gray-100 bg-white px-3 py-3 sm:px-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            maxLength={500}
            aria-label="Ask Deo about a product"
            onChange={(event) => {
              setInput(event.target.value);
            }}
            placeholder="Ask about a product..."
            className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-3 text-sm text-gray-900 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100"
          />

          <button
            type="submit"
            disabled={loading || cartBusy || !input.trim()}
            aria-label="Send message"
            className="flex shrink-0 items-center justify-center rounded-xl bg-green-700 px-4 py-3 text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m22 2-7 20-4-9-9-4Z" />
              <path d="M22 2 11 13" />
            </svg>
          </button>
        </form>

        <p className="mt-2 text-center text-[10px] leading-relaxed text-gray-500">
          AI-generated product information. Not medical advice.
        </p>
      </div>
    </div>
  );
}

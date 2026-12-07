import type { CatalogueProduct } from "./ai-product-context";

export type CartOption = { id: string; name: string; price: number };
type Message = { role: "user" | "assistant"; content: string };
const normalize = (s: string) => " " + s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
const hasName = (text: string, name: string) => normalize(text).includes(normalize(name));
const size = (s: string) => s.toLowerCase().match(/\b\d+\s*(?:g|kg|ml|l)\b/g)?.map(v => v.replace(/\s/g, "")) ?? [];
export function isCartRequest(text: string) {
  return /\b(cart|basket)\b|කාර්ට්|කාට්/i.test(text);
}

// Conversation is only a hint for displaying choices; it never executes a cart mutation.
export function cartChoices(products: CatalogueProduct[], messages: Message[]): CartOption[] {
  const current = messages.at(-1)?.content ?? "";
  const available = products.filter(p => (p.inventory?.quantity ?? 0) > 0);
  const previous = messages.slice(0, -1).reverse();
  const explicit = products.filter(p => hasName(current, p.name));
  let matches = available.filter(p => hasName(current, p.name));
  if (!explicit.length) {
    const context = previous.map(m => m.content).join(" ");
    const mentioned = available.filter(p => hasName(context, p.name));
    const preferredSizes = size(current).length ? size(current) : size(previous.find(m => m.role === "user" && size(m.content).length)?.content ?? "");
    const sized = preferredSizes.length ? mentioned.filter(p => size(p.name).some(v => preferredSizes.includes(v))) : mentioned;
    matches = sized;
  }
  return matches.slice(0, 3).map(p => ({ id: p.id, name: p.name, price: Number(p.price.toString()) })).filter(p => Number.isFinite(p.price) && p.price > 0);
}

export function claimsCartMutation(text: string) {
  return /\b(cart|basket)\b/i.test(text) && /\b(added|removed|updated|cleared|emptied|placed|completed|saved|done)\b/i.test(text);
}

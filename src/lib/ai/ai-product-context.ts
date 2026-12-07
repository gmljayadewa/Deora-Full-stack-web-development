export type CatalogueProduct = {
  id: string;
  name: string;
  price: { toString(): string };
  description: string | null;
  ingredients: string;
  usage: string;
  safetyInformation: string | null;
  storageInstructions: string | null;
  category: { name: string };
  inventory: { quantity: number } | null;
};

export function formatProductContext(products: CatalogueProduct[]): string {
  return JSON.stringify(products.map(p => ({
    name: p.name,
    price: p.price.toString(),
    category: p.category.name,
    productPage: "/products/" + encodeURIComponent(p.id),
    description: p.description?.slice(0, 750),
    ingredients: p.ingredients.slice(0, 1000),
    usage: p.usage.slice(0, 1000),
    safetyInformation: p.safetyInformation?.slice(0, 1200),
    storageInstructions: p.storageInstructions?.slice(0, 600),
    stock: (p.inventory?.quantity ?? 0) > 0 ? "in stock" : "out of stock",
  })));
}

// Keep the full formatter above for existing tooling; chat uses this bounded view.
const bytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value), "utf8");
const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const common = new Set(["capsules", "capsule", "tea", "powder", "candy", "product", "products", "booster", "vitamin", "and", "the", "for"]);

function matches(product: CatalogueProduct, question: string): number {
  const q = " " + normalize(question) + " ";
  const name = normalize(product.name);
  if (name && q.includes(" " + name + " ")) return 100;
  const words = name.split(" ").filter(word => word.length >= 3 && !common.has(word));
  return words.reduce((score, word) => score + (q.includes(" " + word + " ") ? 10 : 0), 0);
}

const indexRow = (p: CatalogueProduct) => [p.name, p.price.toString(), p.category.name, (p.inventory?.quantity ?? 0) > 0 ? "in stock" : "out of stock"];
export function formatCompactProductContext(products: CatalogueProduct[], question = "", history = ""): string {
  const ranked = products.map(p => ({ p, score: matches(p, question) * 10 + matches(p, history) }))
    .sort((a, b) => b.score - a.score);
  const index: string[][] = [];
  for (const { p } of ranked) {
    const row = indexRow(p);
    if (bytes([...index, row]) <= 2800) index.push(row);
  }
  const payload = { indexColumns: ["name", "price LKR", "category", "availability"], index, omitted: products.length - index.length, details: [] as object[] };
  for (const { p } of ranked.filter(item => item.score > 0).slice(0, 3)) {
    const detail = {
      name: p.name,
      productPage: "/products/" + encodeURIComponent(p.id),
      ingredients: p.ingredients?.slice(0, 320),
      description: p.description?.slice(0, 180),
      safetyInformation: p.safetyInformation?.slice(0, 220),
      storageInstructions: p.storageInstructions?.slice(0, 160),
      usage: p.usage?.slice(0, 220),
    };
    if (bytes({ ...payload, details: [...payload.details, detail] }) <= 4300) payload.details.push(detail);
  }
  return JSON.stringify(payload);
}

// Narrow, non-medical food-flavour questions can be answered directly from stock.
const tasteWords = new Set("do you have any anything something what which are there can i get want looking for recommend show me please a some items item product products mix mixed combination food foods snack snacks treat treats sweet spicy and both flavour flavor that is with".split(" "));
export function catalogueTasteReply(products: CatalogueProduct[], question: string): string | null {
  const normalized = normalize(question).replace(/\bsweer\b/g, "sweet");
  const words = normalized.split(" ");
  const sweet = words.includes("sweet");
  const spicy = words.includes("spicy");
  if ((!sweet && !spicy) || words.length > 24 || !words.every(word => tasteWords.has(word))) return null;
  const matches = products.filter(p => {
    if ((p.inventory?.quantity ?? 0) <= 0 || !["others", "kitchen essentials"].includes(normalize(p.category.name))) return false;
    const description = normalize((p.description ?? "").slice(0, 900));
    const mixed = /\b(?:sweet and spicy|spicy and sweet)\b/.test(description);
    if (sweet && spicy) return mixed;
    if (sweet) return mixed || /\b(?:sweet treat|sweet flavour|sweet flavor|sweet and savoury|sweet and savory)\b/.test(description);
    return mixed || /\b(?:spicy taste|spicy warmth|spicy flavour|spicy flavor|peppery finish)\b/.test(description);
  }).slice(0, 3);
  if (!matches.length) return "I couldn't find an in-stock item matching that flavour. You can explore our Shop for other options.";
  return "Yes! Here are some in-stock options:\n\n" + matches.map(p => "- **" + p.name + "** — Rs. " + p.price.toString()).join("\n");
}

// Only answer narrow, non-medical catalogue requests without an AI provider.
export function catalogueFallback(products: CatalogueProduct[], question: string): string {
  const taste = catalogueTasteReply(products, question);
  if (taste) return taste;
  const q = normalize(question);
  const available = products.filter(p => (p.inventory?.quantity ?? 0) > 0);
  if (/^(what products do you recommend|what do you recommend|recommend products|show me products|what products do you sell|what products are available|list products)$/.test(q)) {
    if (!available.length) return "No products are currently in stock. Please check our Shop again later.";
    const byCategory = new Map<string, CatalogueProduct>();
    for (const p of available) if (!byCategory.has(p.category.name)) byCategory.set(p.category.name, p);
    const items = [...byCategory.values()].slice(0, 3).map(p => "- **" + p.name + "** — Rs. " + p.price.toString());
    return "Here are a few in-stock options:\n\n" + items.join("\n") + "\n\nWhat type of product would you like?";
  }
  const single = products.find(p => {
    const name = normalize(p.name);
    return name && [name, "price of " + name, "what is the price of " + name, "is " + name + " in stock", "do you have " + name, "tell me about " + name].includes(q);
  });
  if (single) return "**" + single.name + "**\n\n- Price: Rs. " + single.price.toString() + "\n- Availability: " + ((single.inventory?.quantity ?? 0) > 0 ? "in stock" : "out of stock") + "\n\nPlease open this product in the Shop to read its ingredients, usage and safety information.";
  if (q === "what are your delivery charges" || q === "how can i place an order") return "Please visit the Shipping page for current delivery information, or use the Shop and Cart to place an order. I cannot access your order or payment details.";
  return "I'm having trouble connecting to my AI service. Please visit the Shop for current product details, or contact Deora for help. I cannot provide medical advice.";
}

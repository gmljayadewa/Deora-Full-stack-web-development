// Shared, dependency-free rules for Sri Lankan shipping configuration.
export const DISTRICTS_BY_PROVINCE = {
  Western: ["Colombo", "Gampaha", "Kalutara"],
  Central: ["Kandy", "Matale", "Nuwara Eliya"],
  Southern: ["Galle", "Matara", "Hambantota"],
  Northern: ["Jaffna", "Kilinochchi", "Mannar", "Mullaitivu", "Vavuniya"],
  Eastern: ["Ampara", "Batticaloa", "Trincomalee"],
  "North Western": ["Kurunegala", "Puttalam"],
  "North Central": ["Anuradhapura", "Polonnaruwa"],
  Uva: ["Badulla", "Monaragala"],
  Sabaragamuwa: ["Kegalle", "Ratnapura"],
} as const;

export const SHIPPING_METHODS = {
  PRIVATE_COURIER: "Private courier",
  NORMAL_POST: "Normal post",
  SPEED_POST: "Speed post",
} as const;
export type ShippingMethod = keyof typeof SHIPPING_METHODS;
export type ShippingPayment = "COD" | "BANK" | "WHATSAPP" | "CARD";
export type ShippingItem = { productId: string; quantity: number };
export type ShippingRateInput = {
  district: string; method: ShippingMethod; maxGrams: number; fee: number;
  packagingGrams: number; cod: boolean; enabled: boolean;
};
export type ShippingOption = {
  method: ShippingMethod; fee: number; weightGrams: number; maxGrams: number;
  totalCents: number;
};
export type ShippingSelection = {
  district: string; method: ShippingMethod; expectedFee: number;
  expectedWeightGrams: number; expectedTotalCents: number;
};
export type QuoteResponse = {
  district: string; subtotalCents: number;
  unitPricesCents: Record<string, number>; options: ShippingOption[];
};
export type ShippingConfig = { mode: "flat" | "zones"; flatFee: number };

export const MAX_WEIGHT_GRAMS = 100_000;
export const MAX_FEE = 1_000_000;
const MAX_TOTAL_CENTS = 9_999_999_999; // Decimal(10,2) in the existing schema.

export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function integerBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}
export function provinceForDistrict(district: string): string | undefined {
  return Object.entries(DISTRICTS_BY_PROVINCE).find(([, districts]) =>
    (districts as readonly string[]).includes(district),
  )?.[0];
}
export function isShippingMethod(value: unknown): value is ShippingMethod {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(SHIPPING_METHODS, value);
}
export function shippingMethodLabel(method: string) {
  return isShippingMethod(method) ? SHIPPING_METHODS[method] : method;
}
export function isShippingPayment(value: unknown): value is ShippingPayment {
  return value === "COD" || value === "BANK" || value === "WHATSAPP" || value === "CARD";
}
export function parseShippingRate(body: unknown): ShippingRateInput | null {
  if (!record(body)) return null;
  const { district, method, maxGrams, fee, packagingGrams, cod, enabled } = body;
  if (
    typeof district !== "string" || !provinceForDistrict(district) ||
    !isShippingMethod(method) ||
    !integerBetween(maxGrams, 1, MAX_WEIGHT_GRAMS) ||
    !integerBetween(fee, 0, MAX_FEE) ||
    !integerBetween(packagingGrams, 0, maxGrams - 1) ||
    typeof cod !== "boolean" || typeof enabled !== "boolean"
  ) return null;
  return { district, method, maxGrams, fee, packagingGrams, cod, enabled };
}
export function parseShippingSelection(body: unknown): ShippingSelection | null {
  if (!record(body)) return null;
  const { district, method, expectedFee, expectedWeightGrams, expectedTotalCents } = body;
  if (
    typeof district !== "string" || !provinceForDistrict(district) ||
    !isShippingMethod(method) ||
    !integerBetween(expectedFee, 0, MAX_FEE) ||
    !integerBetween(expectedWeightGrams, 1, MAX_WEIGHT_GRAMS) ||
    !integerBetween(expectedTotalCents, 0, MAX_TOTAL_CENTS)
  ) return null;
  return { district, method, expectedFee, expectedWeightGrams, expectedTotalCents };
}
export function parseShippingItems(value: unknown): ShippingItem[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 50) return null;
  const quantities = new Map<string, number>();
  for (const item of value) {
    if (!record(item) || typeof item.productId !== "string" ||
      item.productId.length < 1 || item.productId.length > 128 ||
      !integerBetween(item.quantity, 1, 99)) return null;
    const quantity = (quantities.get(item.productId) ?? 0) + item.quantity;
    if (quantity > 99) return null;
    quantities.set(item.productId, quantity);
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }))
    .sort((a, b) => a.productId.localeCompare(b.productId));
}

export class ShippingError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

type PricedLine = {
  product: { id: string; weightGrams: number | null; price: unknown };
  quantity: number;
};
type RateRow = Omit<ShippingRateInput, "method"> & { method: string };

// Weights are integer grams. The entire package includes one packaging allowance,
// not a packaging allowance for every product.
export function calculateShippingQuote(
  district: string,
  payment: ShippingPayment,
  lines: PricedLine[],
  rows: RateRow[],
): QuoteResponse {
  if (!provinceForDistrict(district) || lines.length === 0) {
    throw new ShippingError("Select a valid delivery district and cart.");
  }
  let productWeight = 0;
  let subtotalCents = 0;
  const unitPricesCents: Record<string, number> = Object.create(null);
  for (const { product, quantity } of lines) {
    if (!integerBetween(product.weightGrams, 1, MAX_WEIGHT_GRAMS)) {
      throw new ShippingError("Delivery weight is not configured for an item. Contact Deora for assistance.", 409);
    }
    if (!integerBetween(quantity, 1, 99)) throw new ShippingError("Invalid quantity.");
    productWeight += product.weightGrams * quantity;
    const priceCents = Math.round(Number(product.price) * 100);
    if (!integerBetween(priceCents, 0, MAX_TOTAL_CENTS)) throw new ShippingError("Invalid product price.");
    unitPricesCents[product.id] = priceCents;
    subtotalCents += priceCents * quantity;
  }
  if (!integerBetween(subtotalCents, 0, MAX_TOTAL_CENTS)) {
    throw new ShippingError("Order total exceeds the supported amount.");
  }
  const eligible = rows
    .map(parseShippingRate)
    .filter((rate): rate is ShippingRateInput => rate !== null)
    .filter(rate => rate.district === district && rate.enabled)
    .sort((a, b) => a.maxGrams - b.maxGrams);
  const options: ShippingOption[] = [];
  for (const method of Object.keys(SHIPPING_METHODS) as ShippingMethod[]) {
    // First choose the correct band by weight. A non-COD band cannot be
    // bypassed by selecting a larger band that happens to support COD.
    const rate = eligible.find(rate =>
      rate.method === method && productWeight + rate.packagingGrams <= rate.maxGrams,
    );
    if (!rate || (payment === "COD" && !rate.cod)) continue;
    const totalCents = subtotalCents + rate.fee * 100;
    if (totalCents > MAX_TOTAL_CENTS) continue;
    options.push({
      method, fee: rate.fee, weightGrams: productWeight + rate.packagingGrams,
      maxGrams: rate.maxGrams, totalCents,
    });
  }
  return { district, subtotalCents, unitPricesCents, options };
}

export function confirmShippingOption(quote: QuoteResponse, selection: ShippingSelection) {
  const option = quote.options.find(o => o.method === selection.method);
  if (quote.district !== selection.district || !option ||
      option.fee !== selection.expectedFee ||
      option.weightGrams !== selection.expectedWeightGrams ||
      option.totalCents !== selection.expectedTotalCents) {
    throw new ShippingError("Delivery rate or order total changed. Refresh the delivery options and confirm again.", 409);
  }
  return option;
}

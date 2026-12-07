export const productDetailLimits = {
  description: 10000,
  ingredients: 10000,
  usage: 10000,
  safetyInformation: 5000,
  storageInstructions: 5000,
} as const;

export function productDetailError(body: Record<string, unknown>): string | null {
  for (const key of Object.keys(productDetailLimits) as (keyof typeof productDetailLimits)[]) {
    const value = body[key];
    if (value === undefined) continue;
    if (typeof value !== "string") return `${key} must be text.`;
    const limit = productDetailLimits[key];
    if (value.length > limit) return `${key} cannot exceed ${limit.toLocaleString("en-US")} characters.`;
  }
  return null;
}

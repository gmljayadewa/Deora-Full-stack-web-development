// Server-side checkout availability.
// Fail closed when the environment variable is missing.
export function isCheckoutEnabled(): boolean {
  return process.env.CHECKOUT_ENABLED === "true";
}

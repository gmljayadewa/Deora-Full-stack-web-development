// Server-side, opt-in feature flag. A configured key alone never enables billing.
export function isGoogleTranslationEnabled(
  enabled = process.env.GOOGLE_TRANSLATE_ENABLED,
  apiKey = process.env.GOOGLE_TRANSLATE_API_KEY,
): boolean {
  return enabled === "true" && Boolean(apiKey?.trim());
}

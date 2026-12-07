import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getClientIp, rateLimit } from "@/lib/rate-limit";
import { isDetailKey, isTranslationLanguage } from "@/lib/product-translation-fields";
import { productDetailLimits } from "@/lib/product-details";
import { sourceHash, translateWithGoogle } from "@/lib/google-product-translation";
import { isGoogleTranslationEnabled } from "@/lib/google-translation-enabled";

export const maxDuration = 30;
function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Public API accepts only a real active product ID, allowlisted section and
// language. It never translates arbitrary text provided by the browser.
export async function GET(request: Request) {
  const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!isGoogleTranslationEnabled() || !apiKey) {
    return reply({ message: "Product translation is temporarily disabled." }, 503);
  }
  const params = new URL(request.url).searchParams;
  const id = params.get("productId");
  const language = params.get("language");
  const field = params.get("field");
  if (!id || id.length > 200 || !isDetailKey(field) || !isTranslationLanguage(language)) {
    return reply({ message: "Invalid translation request." }, 400);
  }
  if (!rateLimit(`product-translation:${getClientIp(request)}`, 60, 60_000)) {
    return reply({ message: "Too many requests. Try again shortly." }, 429);
  }

  try {
    const product = await prisma.product.findFirst({
      where: { id, isActive: true },
      select: { description: true, ingredients: true, usage: true, safetyInformation: true, storageInstructions: true },
    });
    if (!product) return reply({ message: "Product not found." }, 404);
    const source = product[field]?.trim() ?? "";
    if (!source) return reply({ source, translation: "" });
    if (source.length > productDetailLimits[field]) return reply({ message: "Source content exceeds the translation limit." }, 422);
    const hash = sourceHash(source);
    const key = { productId: id, language, field };
    const cached = await prisma.productTranslationCache.findUnique({ where: { productId_language_field: key } });
    if (cached?.sourceHash === hash && cached.translatedText !== null) {
      return reply({ source, translation: cached.translatedText });
    }

    // Atomic claim across all server instances. Identical concurrent requests
    // cannot each call the paid API. Expired leases also permit recovery.
    const token = randomUUID();
    const claimed = await prisma.$queryRaw<{ leaseToken: string }[]>`
      INSERT INTO "product_translation_cache" ("productId", "language", "field", "sourceHash", "leaseToken", "leaseUntil")
      VALUES (${id}, ${language}, ${field}, ${hash}, ${token}, CURRENT_TIMESTAMP + INTERVAL '45 seconds')
      ON CONFLICT ("productId", "language", "field") DO UPDATE
      SET "sourceHash" = EXCLUDED."sourceHash", "translatedText" = NULL,
          "leaseToken" = EXCLUDED."leaseToken", "leaseUntil" = EXCLUDED."leaseUntil"
      WHERE ("product_translation_cache"."leaseUntil" <= CURRENT_TIMESTAMP
        AND ("product_translation_cache"."sourceHash" <> EXCLUDED."sourceHash"
          OR "product_translation_cache"."translatedText" IS NULL))
      RETURNING "leaseToken"
    `;
    if (!claimed.length) {
      const ready = await prisma.productTranslationCache.findUnique({ where: { productId_language_field: key } });
      if (ready?.sourceHash === hash && ready.translatedText !== null) return reply({ source, translation: ready.translatedText });
      return reply({ message: "Translation is preparing or cooling down. Please try again shortly." }, 202);
    }

    try {
      const translation = await translateWithGoogle(source, language, apiKey);
      const result = await prisma.productTranslationCache.updateMany({
        where: { ...key, sourceHash: hash, leaseToken: token },
        data: { translatedText: translation, leaseToken: null, leaseUntil: new Date() },
      });
      if (!result.count) return reply({ message: "Translation changed. Please retry." }, 202);
      return reply({ source, translation });
    } catch {
      // Cooldown prevents repeated upstream failures triggering a paid retry loop.
      await prisma.productTranslationCache.updateMany({
        where: { ...key, sourceHash: hash, leaseToken: token },
        data: { leaseToken: null, leaseUntil: new Date(Date.now() + 60_000) },
      });
      return reply({ message: "Google Translate is temporarily unavailable. Original English text is shown." }, 503);
    }
  } catch {
    return reply({ message: "Translation temporarily unavailable." }, 503);
  }
}

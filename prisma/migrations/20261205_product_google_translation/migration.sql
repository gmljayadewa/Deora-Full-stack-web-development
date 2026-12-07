CREATE TABLE "product_translation_cache" (
  "productId" TEXT NOT NULL,
  "language" TEXT NOT NULL,
  "field" TEXT NOT NULL,
  "sourceHash" TEXT NOT NULL,
  "translatedText" TEXT,
  "leaseToken" TEXT,
  "leaseUntil" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "product_translation_cache_pkey" PRIMARY KEY ("productId", "language", "field"),
  CONSTRAINT "product_translation_cache_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

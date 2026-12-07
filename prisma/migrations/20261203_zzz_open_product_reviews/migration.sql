CREATE TABLE "open_product_reviews" (
 "id" TEXT PRIMARY KEY, "productId" TEXT NOT NULL REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "userId" TEXT REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "name" TEXT NOT NULL, "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5), "comment" TEXT NOT NULL,
 "verified" BOOLEAN NOT NULL DEFAULT false, "fingerprint" TEXT UNIQUE, "status" "ReviewStatus" NOT NULL DEFAULT 'APPROVED',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "open_product_reviews_userId_productId_key" UNIQUE ("userId","productId")
);
CREATE INDEX "open_product_reviews_productId_status_createdAt_idx" ON "open_product_reviews"("productId","status","createdAt");

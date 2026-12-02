CREATE TYPE "ReviewStatus" AS ENUM ('PENDING','APPROVED','REJECTED');
CREATE TABLE "reviews" ("id" TEXT PRIMARY KEY, "orderItemId" TEXT NOT NULL UNIQUE REFERENCES "order_items"("id") ON DELETE CASCADE ON UPDATE CASCADE, "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5), "comment" TEXT NOT NULL CHECK (char_length("comment") BETWEEN 10 AND 500), "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "reviews_status_createdAt_idx" ON "reviews"("status", "createdAt");

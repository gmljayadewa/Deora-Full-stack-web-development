CREATE TABLE "website_reviews" ("id" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5), "comment" TEXT NOT NULL, "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "website_reviews_status_createdAt_idx" ON "website_reviews"("status", "createdAt");
CREATE TABLE "newsletter_subscribers" ("email" TEXT PRIMARY KEY, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE "store_promotions" ("id" TEXT PRIMARY KEY, "title" TEXT NOT NULL, "description" TEXT NOT NULL, "conditions" TEXT NOT NULL);

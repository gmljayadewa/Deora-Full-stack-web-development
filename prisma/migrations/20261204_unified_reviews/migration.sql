BEGIN;
CREATE TABLE "unified_reviews" (
 "id" TEXT PRIMARY KEY, "type" TEXT NOT NULL CHECK ("type" IN ('PRODUCT','WEBSITE')),
 "userId" TEXT REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "productId" TEXT REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 "orderItemId" TEXT REFERENCES "order_items"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "name" TEXT NOT NULL, "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5), "comment" TEXT NOT NULL,
 "verified" BOOLEAN NOT NULL DEFAULT false, "fingerprint" TEXT UNIQUE, "ownerKey" TEXT UNIQUE,
 "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CHECK (("type"='PRODUCT' AND "productId" IS NOT NULL) OR ("type"='WEBSITE' AND "productId" IS NULL AND "orderItemId" IS NULL))
);
INSERT INTO "unified_reviews" ("id","type","userId","productId","orderItemId","name","rating","comment","verified","status","createdAt","updatedAt")
SELECT 'legacy:'||r.id,'PRODUCT',o."userId",i."productId",i.id,u.name,r.rating,r.comment,o.status='DELIVERED',r.status,r."createdAt",r."createdAt" FROM reviews r JOIN order_items i ON i.id=r."orderItemId" JOIN orders o ON o.id=i."orderId" JOIN users u ON u.id=o."userId";
INSERT INTO "unified_reviews" ("id","type","userId","productId","name","rating","comment","verified","fingerprint","status","createdAt","updatedAt")
SELECT 'open:'||id,'PRODUCT',"userId","productId",name,rating,comment,verified,fingerprint,status,"createdAt","createdAt" FROM open_product_reviews;
INSERT INTO "unified_reviews" ("id","type","name","rating","comment","status","createdAt","updatedAt")
SELECT 'website:'||id,'WEBSITE',name,rating,comment,status,"createdAt","createdAt" FROM website_reviews;
WITH ranked AS (SELECT id, "userId"||':'||"productId" AS k, row_number() OVER(PARTITION BY "userId","productId" ORDER BY "createdAt" DESC,id) AS rn FROM unified_reviews WHERE "userId" IS NOT NULL AND "type"='PRODUCT') UPDATE unified_reviews u SET "ownerKey"=r.k FROM ranked r WHERE u.id=r.id AND r.rn=1;
CREATE INDEX "unified_reviews_type_status_createdAt_idx" ON unified_reviews("type",status,"createdAt");
CREATE INDEX "unified_reviews_userId_productId_idx" ON unified_reviews("userId","productId");
DO $$ BEGIN IF (SELECT count(*) FROM unified_reviews) <> ((SELECT count(*) FROM reviews)+(SELECT count(*) FROM open_product_reviews)+(SELECT count(*) FROM website_reviews)) THEN RAISE EXCEPTION 'Review migration count mismatch'; END IF; END $$;
COMMIT;

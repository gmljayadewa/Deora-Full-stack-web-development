-- Add Other category and SKU prefix; never change existing SKU or product.
BEGIN;
LOCK TABLE "categories" IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE "products" IN SHARE ROW EXCLUSIVE MODE;
CREATE OR REPLACE FUNCTION deora_sku_prefix(category_name TEXT)
RETURNS TEXT LANGUAGE SQL IMMUTABLE STRICT AS $$
    SELECT CASE lower(btrim(category_name))
        WHEN 'capsules' THEN 'DEO-CAP-'
        WHEN 'nutrition' THEN 'DEO-NUT-'
        WHEN 'spices' THEN 'DEO-SPC-'
        WHEN 'tea' THEN 'DEO-TEA-'
        WHEN 'pickles' THEN 'DEO-PKL-'
        WHEN 'wellness' THEN 'DEO-WEL-'
        WHEN 'other' THEN 'DEO-OTH-'
        ELSE NULL
    END;
$$;

INSERT INTO "categories" ("id","name","description","createdAt","updatedAt")
SELECT 'deora-category-other','Other','Sweets and other food products',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM "categories" WHERE lower(btrim("name"))='other');
INSERT INTO "product_sku_counters" ("prefix","lastValue")
SELECT 'DEO-OTH-',coalesce(max(substring(p.sku FROM 9)::BIGINT),0)
FROM "products" p WHERE left(p.sku,8)='DEO-OTH-'
ON CONFLICT ("prefix") DO UPDATE SET "lastValue"=greatest("product_sku_counters"."lastValue",EXCLUDED."lastValue");
COMMIT;

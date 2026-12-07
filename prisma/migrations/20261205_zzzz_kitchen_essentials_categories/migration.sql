-- Keep original category IDs and SKU prefixes; rename display names only.
BEGIN;
LOCK TABLE "categories" IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE "products" IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM "categories" c JOIN "products" p ON p."categoryId"=c.id WHERE lower(btrim(c.name)) IN ('wellness','pickles')) THEN
        RAISE EXCEPTION 'Wellness or Pickles contains products; review the locked SKU/category before proceeding.';
    END IF;
    IF (SELECT count(*) FROM "categories" WHERE lower(btrim(name)) IN ('spices','kitchen essentials')) <> 1 THEN
        RAISE EXCEPTION 'Expected exactly one Spices / Kitchen Essentials category.';
    END IF;
    IF (SELECT count(*) FROM "categories" WHERE lower(btrim(name)) IN ('other','others')) <> 1 THEN
        RAISE EXCEPTION 'Expected exactly one Other / Others category.';
    END IF;
END;
$$;
UPDATE "categories" SET name='Kitchen Essentials',"updatedAt"=CURRENT_TIMESTAMP WHERE lower(btrim(name))='spices';
UPDATE "categories" SET name='Others',"updatedAt"=CURRENT_TIMESTAMP WHERE lower(btrim(name))='other';
DELETE FROM "categories" WHERE lower(btrim(name)) IN ('wellness','pickles');
CREATE OR REPLACE FUNCTION deora_sku_prefix(category_name TEXT)
RETURNS TEXT LANGUAGE SQL IMMUTABLE STRICT AS $$
    SELECT CASE lower(btrim(category_name))
        WHEN 'capsules' THEN 'DEO-CAP-'
        WHEN 'nutrition' THEN 'DEO-NUT-'
        WHEN 'kitchen essentials' THEN 'DEO-SPC-'
        WHEN 'tea' THEN 'DEO-TEA-'
        WHEN 'others' THEN 'DEO-OTH-'
        ELSE NULL
    END;
$$;
COMMIT;

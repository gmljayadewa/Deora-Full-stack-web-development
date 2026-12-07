-- Final catalogue: six categories. Never reassign immutable SKU or delete a product.
BEGIN;
LOCK TABLE "categories" IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE "products" IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM "categories" c JOIN "products" p ON p."categoryId"=c.id WHERE lower(btrim(c.name))='pickles') THEN
        RAISE EXCEPTION 'Pickles already contains products. Stop and review immutable SKU/category before proceeding.';
    END IF;
END;
$$;
DELETE FROM "categories" WHERE lower(btrim("name"))='pickles';
CREATE OR REPLACE FUNCTION deora_sku_prefix(category_name TEXT)
RETURNS TEXT LANGUAGE SQL IMMUTABLE STRICT AS $$
    SELECT CASE lower(btrim(category_name))
        WHEN 'capsules' THEN 'DEO-CAP-'
        WHEN 'nutrition' THEN 'DEO-NUT-'
        WHEN 'spices' THEN 'DEO-SPC-'
        WHEN 'tea' THEN 'DEO-TEA-'
        WHEN 'wellness' THEN 'DEO-WEL-'
        WHEN 'other' THEN 'DEO-OTH-'
        ELSE NULL
    END;
$$;
-- Keep unused PKL counter reserved, rather than reusing a previous number.
COMMIT;

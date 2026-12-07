-- Preserve assigned SKUs and allocate all future SKUs inside the product write.
BEGIN;

LOCK TABLE "products" IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE "categories" IN SHARE MODE;

CREATE TABLE "product_sku_counters" (
    "prefix" TEXT NOT NULL,
    "lastValue" BIGINT NOT NULL,
    CONSTRAINT "product_sku_counters_pkey" PRIMARY KEY ("prefix")
);

CREATE FUNCTION deora_sku_prefix(category_name TEXT)
RETURNS TEXT LANGUAGE SQL IMMUTABLE STRICT AS $$
    SELECT CASE lower(btrim(category_name))
        WHEN 'capsules' THEN 'DEO-CAP-'
        WHEN 'nutrition' THEN 'DEO-NUT-'
        WHEN 'spices' THEN 'DEO-SPC-'
        WHEN 'tea' THEN 'DEO-TEA-'
        ELSE NULL
    END;
$$;

-- Refuse to silently rewrite any existing invalid or mismatched SKU.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "products" p
        JOIN "categories" c ON c.id = p."categoryId"
        WHERE p.sku IS NOT NULL AND (
            deora_sku_prefix(c.name) IS NULL
            OR p.sku !~ '^DEO-(CAP|NUT|SPC|TEA)-[0-9]{3,}$'
            OR left(p.sku, 8) <> deora_sku_prefix(c.name)
            OR substring(p.sku FROM 9) !~ '[1-9]'
        )
    ) THEN
        RAISE EXCEPTION 'Existing SKU has an invalid format or category. Review catalogue before migrating.';
    END IF;
END;
$$;

-- The 27 published catalogue codes are reserved, including on a deployment
-- where the previous nullable SKU migration has not been manually backfilled.
WITH catalogue(category_name, product_name, sku) AS (
    VALUES
      ('Capsules', 'Ashwagandha Capsules', 'DEO-CAP-001'),
      ('Capsules', 'Cinnamon Capsules', 'DEO-CAP-002'),
      ('Capsules', 'Curry Leaves Capsules', 'DEO-CAP-003'),
      ('Capsules', 'Gotukola Capsules', 'DEO-CAP-004'),
      ('Capsules', 'Heenbovitiya Capsules', 'DEO-CAP-005'),
      ('Capsules', 'Karavila Capsules', 'DEO-CAP-006'),
      ('Capsules', 'Keselmuwa Capsules', 'DEO-CAP-007'),
      ('Capsules', 'Lunuwila Capsules', 'DEO-CAP-008'),
      ('Capsules', 'Moringa Capsules', 'DEO-CAP-009'),
      ('Capsules', 'Niwithi Capsules', 'DEO-CAP-010'),
      ('Capsules', 'Thripala Capsules', 'DEO-CAP-011'),
      ('Capsules', 'Turmeric Capsules', 'DEO-CAP-012'),
      ('Nutrition', 'Heenbovitiya Nutrition Mix', 'DEO-NUT-001'),
      ('Nutrition', 'Mix Porridge', 'DEO-NUT-002'),
      ('Nutrition', 'Poshana Kenda', 'DEO-NUT-003'),
      ('Spices', 'Chai Masala', 'DEO-SPC-001'),
      ('Spices', 'Curry Powder', 'DEO-SPC-002'),
      ('Spices', 'Fish Curry Powder', 'DEO-SPC-003'),
      ('Spices', 'Maluambulthiyal Powder', 'DEO-SPC-004'),
      ('Spices', 'Meat Curry Powder', 'DEO-SPC-005'),
      ('Spices', 'Rasam Powder', 'DEO-SPC-006'),
      ('Spices', 'Roasted Curry Powder', 'DEO-SPC-007'),
      ('Tea', 'Amla Tea', 'DEO-TEA-001'),
      ('Tea', 'Cinnamon Tea', 'DEO-TEA-002'),
      ('Tea', 'Ginger Coriander Tea', 'DEO-TEA-003'),
      ('Tea', 'Heenbovitiya Tea', 'DEO-TEA-004'),
      ('Tea', 'Lotus Tea', 'DEO-TEA-005')
)
UPDATE "products" p
SET sku = catalogue.sku
FROM "categories" c, catalogue
WHERE p."categoryId" = c.id
  AND lower(btrim(c.name)) = lower(catalogue.category_name)
  AND lower(btrim(p.name)) = lower(catalogue.product_name)
  AND p.sku IS NULL;

-- Start at the highest existing number, never the current product count.
INSERT INTO "product_sku_counters" ("prefix", "lastValue")
SELECT t.prefix, greatest(t.reserved, coalesce(max(substring(p.sku FROM 9)::BIGINT), 0))
FROM (VALUES ('DEO-CAP-', 12), ('DEO-NUT-', 3), ('DEO-SPC-', 7), ('DEO-TEA-', 5)) t(prefix, reserved)
LEFT JOIN "products" p ON left(p.sku, 8) = t.prefix
GROUP BY t.prefix, t.reserved;

CREATE FUNCTION deora_allocate_product_sku(category_id TEXT)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
    sku_prefix TEXT;
    next_number BIGINT;
BEGIN
    SELECT deora_sku_prefix(c.name) INTO sku_prefix
    FROM "categories" c WHERE c.id = category_id;
    IF sku_prefix IS NULL THEN
        RAISE EXCEPTION 'Unsupported product SKU category';
    END IF;

    -- UPDATE takes a row lock, so concurrent inserts cannot get the same number.
    UPDATE "product_sku_counters"
    SET "lastValue" = "lastValue" + 1
    WHERE "prefix" = sku_prefix
    RETURNING "lastValue" INTO next_number;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Missing SKU counter';
    END IF;

    RETURN sku_prefix || lpad(next_number::TEXT, greatest(3, length(next_number::TEXT)), '0');
END;
$$;

-- Backfill other legacy products if present; known existing SKUs never change.
DO $$
DECLARE
    item RECORD;
BEGIN
    FOR item IN SELECT id, "categoryId" FROM "products" WHERE sku IS NULL ORDER BY "categoryId", name, id
    LOOP
        UPDATE "products" SET sku = deora_allocate_product_sku(item."categoryId")
        WHERE id = item.id;
    END LOOP;
END;
$$;

CREATE FUNCTION deora_guard_product_sku()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.sku IS NOT NULL THEN
            RAISE EXCEPTION 'SKU is generated automatically';
        END IF;
        NEW.sku := deora_allocate_product_sku(NEW."categoryId");
    ELSE
        IF NEW.sku IS DISTINCT FROM OLD.sku THEN
            RAISE EXCEPTION 'SKU cannot be changed';
        END IF;
        IF NEW."categoryId" IS DISTINCT FROM OLD."categoryId" THEN
            RAISE EXCEPTION 'Product category is locked to its SKU';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER deora_product_sku_guard
BEFORE INSERT OR UPDATE ON "products"
FOR EACH ROW EXECUTE FUNCTION deora_guard_product_sku();

COMMIT;

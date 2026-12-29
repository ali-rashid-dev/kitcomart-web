ALTER TABLE "cart_item" DROP CONSTRAINT IF EXISTS "cart_item_cartId_productId_variantId_key";
WITH "quantity_totals" AS (
    SELECT
        "cartId",
        "productId",
        MIN("id") AS "keepId",
        LEAST(SUM("quantity"), 99) AS "quantity"
    FROM "cart_item"
    GROUP BY "cartId", "productId"
    HAVING COUNT(*) > 1
)
UPDATE "cart_item" AS "item"
SET "quantity" = "totals"."quantity"
FROM "quantity_totals" AS "totals"
WHERE "item"."id" = "totals"."keepId";

DELETE FROM "cart_item" a
USING "cart_item" b
WHERE a."cartId" = b."cartId"
  AND a."productId" = b."productId"
  AND a."id" > b."id";
ALTER TABLE "cart_item" DROP COLUMN IF EXISTS "variantId";
ALTER TABLE "cart_item" ADD CONSTRAINT "cart_item_cartId_productId_key"
UNIQUE ("cartId", "productId");

UPDATE "order_item" AS "item"
SET "name" = CONCAT(
    "item"."name",
    ' (',
    COALESCE(NULLIF("item"."sku", ''), "item"."variantAttributes"::text, 'variant'),
    ')'
)
WHERE "item"."variantId" IS NOT NULL;

ALTER TABLE "order_item" DROP COLUMN IF EXISTS "variantId";
ALTER TABLE "order_item" DROP COLUMN IF EXISTS "variantAttributes";

WITH "active_variant" AS (
    SELECT DISTINCT ON ("productId")
        "productId",
        "price",
        "salePrice"
    FROM "product_variant"
    WHERE "isActive" = true
    ORDER BY
        "productId",
        COALESCE("salePrice", "price"),
        "createdAt",
        "id"
)
UPDATE "product" AS "product"
SET
    "price" = "variant"."price",
    "salePrice" = "variant"."salePrice"
FROM "active_variant" AS "variant"
WHERE "product"."id" = "variant"."productId"
  AND "product"."variantsEnabled" = true;

UPDATE "product"
SET "isPublished" = false
WHERE "variantsEnabled" = true
  AND NOT EXISTS (
      SELECT 1
      FROM "product_variant"
      WHERE "product_variant"."productId" = "product"."id"
        AND "product_variant"."isActive" = true
  );

DROP TABLE IF EXISTS "product_variant";
ALTER TABLE "product" DROP COLUMN IF EXISTS "variantsEnabled";

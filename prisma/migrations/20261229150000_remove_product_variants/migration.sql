ALTER TABLE "cart_item" DROP CONSTRAINT IF EXISTS "cart_item_cartId_productId_variantId_key";
DELETE FROM "cart_item" a
USING "cart_item" b
WHERE a."cartId" = b."cartId"
  AND a."productId" = b."productId"
  AND a."id" > b."id";
ALTER TABLE "cart_item" DROP COLUMN IF EXISTS "variantId";
ALTER TABLE "cart_item" ADD CONSTRAINT "cart_item_cartId_productId_key"
UNIQUE ("cartId", "productId");

ALTER TABLE "order_item" DROP COLUMN IF EXISTS "variantId";
ALTER TABLE "order_item" DROP COLUMN IF EXISTS "variantAttributes";

DROP TABLE IF EXISTS "product_variant";
ALTER TABLE "product" DROP COLUMN IF EXISTS "variantsEnabled";

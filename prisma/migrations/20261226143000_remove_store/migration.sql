ALTER TABLE "user" DROP CONSTRAINT IF EXISTS "user_storeId_fkey";
ALTER TABLE "product" DROP CONSTRAINT IF EXISTS "product_storeId_fkey";
ALTER TABLE "product_submission" DROP CONSTRAINT IF EXISTS "product_submission_storeId_fkey";
ALTER TABLE "order" DROP CONSTRAINT IF EXISTS "order_storeId_fkey";
ALTER TABLE "rider_settlement" DROP CONSTRAINT IF EXISTS "rider_settlement_storeId_fkey";

DROP INDEX IF EXISTS "product_storeId_isPublished_enabled_deletedAt_idx";
DROP INDEX IF EXISTS "product_submission_storeId_status_submittedAt_idx";
DROP INDEX IF EXISTS "order_storeId_status_idx";
DROP INDEX IF EXISTS "rider_settlement_storeId_createdAt_idx";

ALTER TABLE "user" DROP COLUMN IF EXISTS "storeId";
ALTER TABLE "product" DROP COLUMN IF EXISTS "storeId";
ALTER TABLE "product_submission" DROP COLUMN IF EXISTS "storeId";
ALTER TABLE "order" DROP COLUMN IF EXISTS "storeId";
ALTER TABLE "rider_settlement" DROP COLUMN IF EXISTS "storeId";

DROP TABLE IF EXISTS "store";

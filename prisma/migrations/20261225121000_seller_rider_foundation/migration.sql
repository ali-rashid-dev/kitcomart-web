-- CreateEnum
CREATE TYPE "ProductSubmissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
BEGIN;
CREATE TYPE "Role_new" AS ENUM ('CUSTOMER', 'ADMIN', 'SELLER', 'RIDER');
ALTER TABLE "user" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "user" ALTER COLUMN "role" TYPE "Role_new"
USING (
    CASE WHEN "role"::text = 'USER' THEN 'CUSTOMER' ELSE "role"::text END
)::"Role_new";
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";
ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT 'CUSTOMER';
COMMIT;

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "OrderStatus" ADD VALUE 'PACKING';
ALTER TYPE "OrderStatus" ADD VALUE 'VERIFYING';
ALTER TYPE "OrderStatus" ADD VALUE 'RETURNED';
ALTER TYPE "OrderStatus" ADD VALUE 'RECEIVED_BY_SELLER';

-- AlterTable
ALTER TABLE "user" ADD COLUMN     "storeId" TEXT,
ALTER COLUMN "role" SET DEFAULT 'CUSTOMER';

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "isPublished" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "purchasePrice" DECIMAL(10,2),
ADD COLUMN     "sellerId" TEXT,
ADD COLUMN     "storeId" TEXT NOT NULL DEFAULT 'store_default';

-- AlterTable
ALTER TABLE "product_variant" ADD COLUMN "purchasePrice" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "order" ADD COLUMN "riderId" TEXT,
ADD COLUMN "storeId" TEXT NOT NULL DEFAULT 'store_default',
ADD COLUMN "customerCalledAt" TIMESTAMP(3);
ALTER TABLE "order" ALTER COLUMN "deliveryFee" SET DEFAULT 40.00;

-- AlterTable
ALTER TABLE "order_item" ADD COLUMN     "keptQuantity" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "verifiedQuantity" INTEGER,
ADD COLUMN     "purchasePrice" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "deliveryFee" DECIMAL(10,2) NOT NULL DEFAULT 40.00,
    "serviceCharge" DECIMAL(10,2) NOT NULL DEFAULT 20.00,
    "deliveryTargetMinutes" INTEGER NOT NULL DEFAULT 20,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "app_settings" ("id", "updatedAt")
VALUES ('default', CURRENT_TIMESTAMP);

-- CreateTable
CREATE TABLE "product_submission" (
    "id" TEXT NOT NULL,
    "productId" TEXT,
    "storeId" TEXT NOT NULL DEFAULT 'store_default',
    "sellerId" TEXT NOT NULL,
    "slug" CITEXT NOT NULL,
    "status" "ProductSubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "rejectionReason" TEXT,
    "deletedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "product_submission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_event" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "fromStatus" "OrderStatus",
    "toStatus" "OrderStatus",
    "reason" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rider_settlement" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "riderId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    "cashCollected" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "deliveryFeeKept" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "sellerDue" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "adminDue" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "sellerReceivedAt" TIMESTAMP(3),
    "adminReceivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rider_settlement_pkey" PRIMARY KEY ("id")
);

UPDATE "order_item" AS item
SET
    "purchasePrice" = COALESCE(
        (SELECT variant."purchasePrice"
         FROM "product_variant" AS variant
         WHERE variant."id" = item."variantId"),
        (SELECT product."purchasePrice"
         FROM "product" AS product
         WHERE product."id" = item."productId")
    ),
    "verifiedQuantity" = item."quantity",
    "keptQuantity" = item."quantity";

ALTER TABLE "product"
    ADD CONSTRAINT "product_price_order_check"
    CHECK (
        ("purchasePrice" IS NULL OR "purchasePrice" >= 0)
        AND ("salePrice" IS NULL OR "salePrice" >= 0)
        AND ("salePrice" IS NULL OR "salePrice" <= "price")
        AND ("purchasePrice" IS NULL OR "purchasePrice" <= COALESCE("salePrice", "price"))
    );

ALTER TABLE "product_variant"
    ADD CONSTRAINT "product_variant_price_order_check"
    CHECK (
        ("purchasePrice" IS NULL OR "purchasePrice" >= 0)
        AND ("salePrice" IS NULL OR "salePrice" >= 0)
        AND ("salePrice" IS NULL OR "salePrice" <= "price")
        AND ("purchasePrice" IS NULL OR "purchasePrice" <= COALESCE("salePrice", "price"))
    );

ALTER TABLE "order_item"
    ADD CONSTRAINT "order_item_kept_quantity_check"
    CHECK ("keptQuantity" >= 0 AND "keptQuantity" <= "quantity"),
    ADD CONSTRAINT "order_item_verified_quantity_check"
    CHECK ("verifiedQuantity" IS NULL OR ("verifiedQuantity" >= 0 AND "verifiedQuantity" <= "quantity")),
    ADD CONSTRAINT "order_item_purchase_price_nonnegative_check"
    CHECK ("purchasePrice" IS NULL OR "purchasePrice" >= 0);

ALTER TABLE "app_settings"
    ADD CONSTRAINT "app_settings_delivery_target_check"
    CHECK ("deliveryTargetMinutes" > 0),
    ADD CONSTRAINT "app_settings_fees_nonnegative_check"
    CHECK ("deliveryFee" >= 0 AND "serviceCharge" >= 0);

ALTER TABLE "rider_settlement"
    ADD CONSTRAINT "rider_settlement_amounts_nonnegative_check"
    CHECK (
        "cashCollected" >= 0
        AND "deliveryFeeKept" >= 0
        AND "sellerDue" >= 0
        AND "adminDue" >= 0
    );

CREATE UNIQUE INDEX "product_submission_one_pending_product_idx"
ON "product_submission"("productId")
WHERE "status" = 'PENDING' AND "productId" IS NOT NULL;

ALTER TABLE "user"
    ADD CONSTRAINT "user_seller_requires_store_check"
    CHECK ("role" <> 'SELLER' OR "storeId" IS NOT NULL);

-- CreateIndex
CREATE INDEX "product_submission_storeId_status_submittedAt_idx" ON "product_submission"("storeId", "status", "submittedAt");

-- CreateIndex
CREATE INDEX "product_submission_sellerId_submittedAt_idx" ON "product_submission"("sellerId", "submittedAt");

-- CreateIndex
CREATE INDEX "product_submission_productId_status_idx" ON "product_submission"("productId", "status");

-- CreateIndex
CREATE INDEX "product_submission_slug_status_idx" ON "product_submission"("slug", "status");

-- CreateIndex
CREATE INDEX "order_event_orderId_createdAt_idx" ON "order_event"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "order_event_actorId_createdAt_idx" ON "order_event"("actorId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "rider_settlement_orderId_key" ON "rider_settlement"("orderId");

-- CreateIndex
CREATE INDEX "rider_settlement_riderId_createdAt_idx" ON "rider_settlement"("riderId", "createdAt");

-- CreateIndex
CREATE INDEX "rider_settlement_storeId_createdAt_idx" ON "rider_settlement"("storeId", "createdAt");

-- CreateIndex
CREATE INDEX "product_storeId_isPublished_enabled_deletedAt_idx" ON "product"("storeId", "isPublished", "enabled", "deletedAt");

-- CreateIndex
CREATE INDEX "product_sellerId_idx" ON "product"("sellerId");

-- CreateIndex
CREATE INDEX "order_storeId_status_idx" ON "order"("storeId", "status");

-- CreateIndex
CREATE INDEX "order_riderId_status_idx" ON "order"("riderId", "status");

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_submission" ADD CONSTRAINT "product_submission_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_submission" ADD CONSTRAINT "product_submission_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_submission" ADD CONSTRAINT "product_submission_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_event" ADD CONSTRAINT "order_event_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rider_settlement" ADD CONSTRAINT "rider_settlement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rider_settlement" ADD CONSTRAINT "rider_settlement_riderId_fkey" FOREIGN KEY ("riderId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;



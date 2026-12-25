CREATE TABLE "store" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "store_pkey" PRIMARY KEY ("id")
);

INSERT INTO "store" ("id", "name", "updatedAt")
VALUES ('store_default', 'Default Store', CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "store" ("id", "name", "updatedAt")
SELECT DISTINCT store_id, 'Store ' || store_id, CURRENT_TIMESTAMP
FROM (
    SELECT "storeId" AS store_id FROM "user" WHERE "storeId" IS NOT NULL
    UNION
    SELECT "storeId" AS store_id FROM "product"
    UNION
    SELECT "storeId" AS store_id FROM "product_submission"
    UNION
    SELECT "storeId" AS store_id FROM "order"
    UNION
    SELECT "storeId" AS store_id FROM "rider_settlement"
) AS store_ids
WHERE store_id IS NOT NULL
ON CONFLICT ("id") DO NOTHING;

ALTER TABLE "user"
    ADD CONSTRAINT "user_storeId_fkey"
    FOREIGN KEY ("storeId") REFERENCES "store"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "product"
    ADD CONSTRAINT "product_storeId_fkey"
    FOREIGN KEY ("storeId") REFERENCES "store"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "product_submission"
    ADD CONSTRAINT "product_submission_storeId_fkey"
    FOREIGN KEY ("storeId") REFERENCES "store"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "order"
    ADD CONSTRAINT "order_storeId_fkey"
    FOREIGN KEY ("storeId") REFERENCES "store"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "rider_settlement"
    ADD CONSTRAINT "rider_settlement_storeId_fkey"
    FOREIGN KEY ("storeId") REFERENCES "store"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

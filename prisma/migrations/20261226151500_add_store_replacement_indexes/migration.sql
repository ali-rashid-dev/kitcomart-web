CREATE INDEX IF NOT EXISTS "product_isPublished_enabled_deletedAt_idx"
ON "product"("isPublished", "enabled", "deletedAt");

CREATE INDEX IF NOT EXISTS "product_submission_status_submittedAt_idx"
ON "product_submission"("status", "submittedAt");

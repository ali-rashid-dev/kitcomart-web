import assert from "node:assert/strict";
import test from "node:test";
import { categoryListQuerySchema, productListQuerySchema } from "./catalog";

test("product catalog query has bounded defaults", () => {
  assert.deepEqual(productListQuerySchema.parse({}), {
    sort: "newest",
    page: 1,
    limit: 20,
  });
  assert.equal(productListQuerySchema.safeParse({ page: "0" }).success, false);
  assert.equal(productListQuerySchema.safeParse({ limit: "101" }).success, false);
  assert.equal(productListQuerySchema.safeParse({ sort: "random" }).success, false);
});

test("product catalog query validates price bounds and normalizes blank text", () => {
  const parsed = productListQuerySchema.parse({ search: "  ", minPrice: "10.50", maxPrice: "20" });
  assert.equal(parsed.search, undefined);
  assert.equal(parsed.minPrice, "10.50");
  assert.equal(productListQuerySchema.safeParse({ minPrice: "20", maxPrice: "10" }).success, false);
  assert.equal(productListQuerySchema.safeParse({ minPrice: "1e3" }).success, false);
});

test("category search accepts an optional bounded search string", () => {
  assert.deepEqual(categoryListQuerySchema.parse({}), {});
  assert.equal(categoryListQuerySchema.safeParse({ search: "x".repeat(101) }).success, false);
});
import assert from "node:assert/strict";
import test from "node:test";
import { createPaginationMeta } from "./pagination";

test("pagination metadata describes pages and boundaries", () => {
  assert.deepEqual(createPaginationMeta(2, 20, 41), {
    page: 2,
    limit: 20,
    totalItems: 41,
    totalPages: 3,
    hasNextPage: true,
    hasPreviousPage: true,
  });
  assert.equal(createPaginationMeta(1, 20, 0).totalPages, 1);
  assert.equal(createPaginationMeta(3, 20, 41).hasNextPage, false);
});
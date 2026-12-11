import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { parseApiQuery, runApiRequest } from "./http";

test("API success responses include request IDs and disable caching", async () => {
  const response = await runApiRequest(async ({ requestId }) => ({
    data: { requestId },
    meta: { page: 1 },
  }));
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.requestId, body.requestId);
  assert.equal(response.headers.get("x-request-id"), body.requestId);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("query validation failures return field details without exposing internals", async () => {
  const response = await runApiRequest(async () => {
    parseApiQuery(z.object({ name: z.string().min(1) }), {});
    return { data: {} };
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.equal(body.error.code, "VALIDATION_ERROR");
  assert.equal(body.error.details[0].path, "name");
});

test("internal Zod errors are treated as unexpected errors", async () => {
  const response = await runApiRequest(async () => {
    z.object({ name: z.string().min(1) }).parse({});
    return { data: {} };
  });
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.equal(body.error.code, "INTERNAL_ERROR");
});

test("API unexpected errors return a generic message", async () => {
  const response = await runApiRequest(async () => {
    throw new Error("database password must not be returned");
  });
  const body = await response.json();

  assert.equal(response.status, 500);
  assert.equal(body.error.code, "INTERNAL_ERROR");
  assert.equal(body.error.message.includes("password"), false);
});
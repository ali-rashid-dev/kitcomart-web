import assert from "node:assert/strict";
import test from "node:test";
import { customerQuerySchema, updateCustomerSchema } from "./customer";

test("customer administration accepts each supported account role", () => {
  for (const role of ["CUSTOMER", "ADMIN", "SELLER", "RIDER"] as const) {
    const result = updateCustomerSchema.safeParse({
      id: "user-id",
      name: "Test User",
      email: "test@example.com",
      role,
    });

    assert.equal(result.success, true, `${role} should be assignable`);
    assert.equal(customerQuerySchema.safeParse({ role }).success, true);
  }

  assert.equal(
    updateCustomerSchema.safeParse({
      id: "user-id",
      name: "Test User",
      email: "test@example.com",
      role: "USER",
    }).success,
    false,
  );
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getDeliveryDeadline, canCancel, type Order } from "../lib/orders/types";
import {
  calculateDeliveryFee,
  calculatePlatformFee,
  calculateOrderTotals,
  filterOrderableCartItems,
} from "../lib/orders/eligibility";
import {
  placeOrderSchema,
  cancelOrderSchema,
  getAdminOrdersSchema,
  updateOrderStatusSchema,
} from "../validations/order";

describe("Order Module Service & Utilities", () => {
  it("only treats active variants as orderable", () => {
    const items = [
      { quantity: 2, product: { enabled: true, variantsEnabled: true }, variant: { isActive: true } },
      { quantity: 3, product: { enabled: true, variantsEnabled: true }, variant: { isActive: true } },
      { quantity: 1, product: { enabled: true, variantsEnabled: true }, variant: { isActive: false } },
      { quantity: 1, product: { enabled: true, variantsEnabled: false }, variant: null },
    ];
    const orderable = filterOrderableCartItems(items);

    assert.equal(orderable.length, 3);
    assert.equal(orderable[0]?.quantity, 2);
    assert.equal(orderable[0]?.variant?.isActive, true);
    assert.equal(orderable[0]?.product.variantsEnabled, true);
    assert.equal(orderable[1]?.quantity, 3);
    assert.equal(orderable[1]?.variant?.isActive, true);
    assert.equal(orderable[1]?.product.variantsEnabled, true);
    assert.equal(orderable[2]?.quantity, 1);
    assert.equal(orderable[2]?.variant, null);
    assert.equal(orderable[2]?.product.variantsEnabled, false);
  });

  it("sets delivery deadline from the configured target", () => {
    const placedAt = new Date("2026-08-19T14:00:00.000Z");
    const deadline = getDeliveryDeadline(placedAt);

    assert.equal(deadline.toISOString(), "2026-08-19T14:20:00.000Z");
    assert.equal(
      getDeliveryDeadline(placedAt, 35).toISOString(),
      "2026-08-19T14:35:00.000Z",
    );
  });

  it("trims address fields before validation and rejects whitespace-only values", () => {
    const validData = {
      fullName: "John Doe",
      phone: "+15551234567",
      house: "  42  ",
      street: "  Maple Street  ",
      area: "  Central  ",
      city: "  Lahore  ",
      postal: " 54000 ",
    };

    const parsed = placeOrderSchema.safeParse(validData);
    assert.equal(parsed.success, true);

    if (parsed.success) {
      assert.equal(parsed.data.house, "42");
      assert.equal(parsed.data.street, "Maple Street");
      assert.equal(parsed.data.area, "Central");
      assert.equal(parsed.data.city, "Lahore");
      assert.equal(parsed.data.postal, "54000");
    }

    const invalid = {
      ...validData,
      house: "   ",
      street: "\t",
      area: "\n",
      city: " ",
      postal: "  ",
    };

    assert.equal(placeOrderSchema.safeParse(invalid).success, false);
  });

  it("rejects invalid lifecycle status transitions", () => {
    const res = updateOrderStatusSchema.safeParse({
      orderId: "ord_123",
      status: "PLACED",
    });

    assert.equal(res.success, true);

    const invalidTransition = updateOrderStatusSchema.safeParse({
      orderId: "ord_123",
      status: "PLACED",
      currentStatus: "delivered",
    });

    assert.equal(invalidTransition.success, false);
    if (!invalidTransition.success) {
      const msg = invalidTransition.error.issues[0]?.message || "";
      assert.match(msg, /Status PLACED is not allowed from delivered/);
    }
  });

  it("evaluates canCancel correctly for order statuses", () => {
    const baseOrder: Order = {
      id: "ord_1",
      code: "ORD-123456",
      status: "placed",
      placedAt: new Date().toISOString(),
      deliveryDate: "2026-08-20T14:00:00.000Z",
      deliverySlot: "Within 24 hours",
      subtotal: 40,
      deliveryFee: 100,
      platformFee: 20,
      total: 160,
      address: {
        fullName: "Jane Doe",
        phone: "+1234567890",
        house: "123",
        street: "Main St",
        area: "Downtown",
        city: "Metropolis",
        postal: "10001",
      },
      items: [],
      timeline: [],
    };

    assert.equal(canCancel({ ...baseOrder, status: "placed" }), false);
    assert.equal(canCancel({ ...baseOrder, status: "packing" }), false);
    assert.equal(canCancel({ ...baseOrder, status: "packed" }), false);
    assert.equal(canCancel({ ...baseOrder, status: "out_for_delivery" }), false);
    assert.equal(canCancel({ ...baseOrder, status: "delivered" }), false);
    assert.equal(canCancel({ ...baseOrder, status: "cancelled" }), false);
  });

  it("validates placeOrderSchema successfully", () => {
    const validData = {
      fullName: "John Doe",
      phone: "+15551234567",
      house: "Apt 4B",
      street: "Green Street",
      area: "North District",
      city: "Springfield",
      postal: "90210",
      notes: "Leave near front door",
    };

    const res = placeOrderSchema.safeParse(validData);
    assert.equal(res.success, true);
  });

  it("rejects invalid placeOrderSchema with missing fields", () => {
    const invalidData = {
      fullName: "J",
      phone: "123",
      house: "",
      street: "",
      area: "",
      city: "",
      postal: "",
    };

    const res = placeOrderSchema.safeParse(invalidData);
    assert.equal(res.success, false);
  });

  it("validates cancelOrderSchema", () => {
    const validData = { orderId: "ord_100", reason: "Changed my mind" };
    assert.equal(cancelOrderSchema.safeParse(validData).success, true);

    const invalidData = { orderId: "", reason: "" };
    assert.equal(cancelOrderSchema.safeParse(invalidData).success, false);
  });

  it("validates getAdminOrdersSchema with empty string defaults and sanitized filters", () => {
    const emptyFilters = {
      search: "",
      status: "all",
      deliveryDate: "",
      page: 1,
      limit: 10,
    };
    const parsedEmpty = getAdminOrdersSchema.safeParse(emptyFilters);
    assert.equal(parsedEmpty.success, true);
    if (parsedEmpty.success) {
      assert.equal(parsedEmpty.data.search, undefined);
      assert.equal(parsedEmpty.data.status, undefined);
      assert.equal(parsedEmpty.data.deliveryDate, undefined);
      assert.equal(parsedEmpty.data.page, 1);
      assert.equal(parsedEmpty.data.limit, 10);
    }

    const validFilters = {
      search: "  ORD-123  ",
      status: "placed",
      deliveryDate: "2026-08-20",
      page: "2",
      limit: "20",
    };
    const parsedValid = getAdminOrdersSchema.safeParse(validFilters);
    assert.equal(parsedValid.success, true);
    if (parsedValid.success) {
      assert.equal(parsedValid.data.search, "ORD-123");
      assert.equal(parsedValid.data.status, "PLACED");
      assert.equal(parsedValid.data.deliveryDate, "2026-08-20");
      assert.equal(parsedValid.data.page, 2);
      assert.equal(parsedValid.data.limit, 20);
    }

    const invalidStatus = { status: "INVALID_STATUS" };
    assert.equal(getAdminOrdersSchema.safeParse(invalidStatus).success, false);

    const invalidDate = { deliveryDate: "2026-02-31" };
    assert.equal(getAdminOrdersSchema.safeParse(invalidDate).success, false);
  });

  it("calculates configured delivery and service fees independent of subtotal", () => {
    assert.equal(calculateDeliveryFee(500), 40);
    assert.equal(calculatePlatformFee(500), 20);
    assert.deepEqual(calculateOrderTotals(500), {
      subtotal: 500,
      deliveryFee: 40,
      platformFee: 20,
      total: 560,
    });

    assert.deepEqual(calculateOrderTotals(1500, { deliveryFee: 75, serviceCharge: 30 }), {
      subtotal: 1500,
      deliveryFee: 75,
      platformFee: 30,
      total: 1605,
    });

    // Fees only apply to non-empty orders.
    assert.equal(calculateDeliveryFee(0), 0);
    assert.equal(calculatePlatformFee(0), 0);
    assert.deepEqual(calculateOrderTotals(0), {
      subtotal: 0,
      deliveryFee: 0,
      platformFee: 0,
      total: 0,
    });
  });

});

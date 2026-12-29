import assert from "node:assert/strict";
import test from "node:test";
import type { CustomerProductWithBrandAndCategory } from "@/repositories/product.repository";
import { toCatalogProduct } from "./catalog";

class TestDecimal {
  constructor(private readonly value: number) {}

  gt(other: TestDecimal | number) {
    return this.value > (other instanceof TestDecimal ? other.value : other);
  }

  lt(other: TestDecimal | number) {
    return this.value < (other instanceof TestDecimal ? other.value : other);
  }

  toFixed(decimalPlaces: number) {
    return this.value.toFixed(decimalPlaces);
  }
}

function makeProduct(overrides: Record<string, unknown> = {}) {
  return {
    id: "product-1",
    slug: "product-1",
    name: "Product 1",
    description: null,
    price: new TestDecimal(12.5),
    salePrice: new TestDecimal(0),
    imageUrl: null,
    category: null,
    brand: null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  } as unknown as CustomerProductWithBrandAndCategory;
}

test("catalog DTO keeps PKR prices decimal-safe for simple products", () => {
  const product = toCatalogProduct(makeProduct());

  assert.equal(product.price, "12.50");
  assert.equal(product.salePrice, "0.00");
  assert.equal(product.effectivePrice, "12.50");
  assert.equal(product.currency, "PKR");
  assert.equal(product.availability, "untracked");
});

test("customer catalog DTO never exposes purchase costs", () => {
  const product = toCatalogProduct(makeProduct({
    purchasePrice: new TestDecimal(5),
  }));

  assert.equal("purchasePrice" in product, false);
});

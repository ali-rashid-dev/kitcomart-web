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
    variantsEnabled: false,
    category: null,
    brand: null,
    variants: [],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    ...overrides,
  } as unknown as CustomerProductWithBrandAndCategory;
}

test("catalog DTO keeps PKR prices decimal-safe and simple-product stock unknown", () => {
  const product = toCatalogProduct(makeProduct());

  assert.equal(product.price, "12.50");
  assert.equal(product.salePrice, "0.00");
  assert.equal(product.effectivePrice, "12.50");
  assert.equal(product.currency, "PKR");
  assert.equal(product.availability, "untracked");
});

test("catalog DTO reports variant availability without exposing stock counts", () => {
  const product = toCatalogProduct(makeProduct({
    variantsEnabled: true,
    variants: [{
      id: "variant-1",
      sku: "SKU-1",
      attributes: { size: "1 kg", internal: 3 },
      price: new TestDecimal(25),
      salePrice: new TestDecimal(20),
      imageUrl: null,
      isActive: true,
    }],
  }));

  assert.equal(product.availability, "available");
  assert.equal(product.variants[0]?.available, true);
  assert.deepEqual(product.variants[0]?.attributes, { size: "1 kg" });
  assert.equal(product.variants[0]?.effectivePrice, "20.00");
});

test("catalog DTO uses the cheapest available variant price and its comparison price", () => {
  const product = toCatalogProduct(makeProduct({
    variantsEnabled: true,
    variants: [
      {
        id: "variant-on-sale",
        sku: "SKU-SALE",
        attributes: { size: "1 kg" },
        price: new TestDecimal(30),
        salePrice: new TestDecimal(10),
        imageUrl: null,
        isActive: true,
      },
      {
        id: "variant-regular",
        sku: "SKU-REGULAR",
        attributes: { size: "500 g" },
        price: new TestDecimal(15),
        salePrice: new TestDecimal(0),
        imageUrl: null,
        isActive: true,
      },
      {
        id: "variant-unavailable",
        sku: "SKU-UNAVAILABLE",
        attributes: { size: "2 kg" },
        price: new TestDecimal(1),
        salePrice: new TestDecimal(0),
        imageUrl: null,
        isActive: false,
      },
    ],
  }));

  assert.equal(product.price, "30.00");
  assert.equal(product.salePrice, "10.00");
  assert.equal(product.effectivePrice, "10.00");
});

test("catalog DTO preserves a selected variant's null sale price", () => {
  const product = toCatalogProduct(makeProduct({
    salePrice: new TestDecimal(5),
    variantsEnabled: true,
    variants: [{
      id: "variant-regular",
      sku: "SKU-REGULAR",
      attributes: { size: "1 kg" },
      price: new TestDecimal(25),
      salePrice: null,
      imageUrl: null,
      isActive: true,
    }],
  }));

  assert.equal(product.price, "25.00");
  assert.equal(product.salePrice, null);
  assert.equal(product.effectivePrice, "25.00");
});

test("customer catalog DTO never exposes purchase costs", () => {
  const product = toCatalogProduct(makeProduct({
    purchasePrice: new TestDecimal(5),
    variantsEnabled: true,
    variants: [{
      id: "variant-1",
      sku: "SKU-1",
      attributes: { size: "1 kg" },
      price: new TestDecimal(25),
      salePrice: null,
      purchasePrice: new TestDecimal(7),
      imageUrl: null,
      isActive: true,
    }],
  }));

  assert.equal("purchasePrice" in product, false);
  assert.equal("purchasePrice" in (product.variants[0] ?? {}), false);
});
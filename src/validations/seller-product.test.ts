import assert from "node:assert/strict";
import test from "node:test";
import { sellerProductPayloadSchema, sellerProductSubmissionSchema } from "./seller-product";

const simpleProduct = {
  name: "Rice",
  purchasePrice: 100,
  salePrice: 120,
  mrp: 150,
};

test("seller product submission requires valid price ordering", () => {
  assert.equal(sellerProductSubmissionSchema.safeParse(simpleProduct).success, true);
  assert.equal(
    sellerProductSubmissionSchema.safeParse({
      ...simpleProduct,
      purchasePrice: 121,
    }).success,
    false,
  );
  assert.equal(
    sellerProductSubmissionSchema.safeParse({
      ...simpleProduct,
      mrp: 119,
    }).success,
    false,
  );
});

test("seller product variants apply the same price and uniqueness rules", () => {
  const product = {
    name: "Rice",
    variantsEnabled: true,
    variants: [{
      sku: "rice-1kg",
      attributes: { weight: "1 kg" },
      purchasePrice: 100,
      salePrice: 120,
      mrp: 150,
      isActive: true,
    }],
  };
  assert.equal(sellerProductSubmissionSchema.safeParse(product).success, true);
  assert.equal(
    sellerProductSubmissionSchema.safeParse({
      ...product,
      variants: [{ ...product.variants[0], purchasePrice: 130 }],
    }).success,
    false,
  );
});

test("stored seller payload uses rupee prices and preserves the price ordering rule", () => {
  const payload = {
    name: "Rice",
    slug: "rice",
    description: null,
    imageUrl: null,
    categoryId: null,
    brandId: null,
    enabled: true,
    variantsEnabled: false,
    purchasePrice: 100,
    salePrice: 120,
    mrp: 150,
    variants: [],
  };
  assert.equal(sellerProductPayloadSchema.safeParse(payload).success, true);
  assert.equal(
    sellerProductPayloadSchema.safeParse({ ...payload, salePrice: 99 }).success,
    false,
  );
});


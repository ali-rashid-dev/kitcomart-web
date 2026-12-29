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

test("stored seller payload uses rupee prices and preserves the price ordering rule", () => {
  const payload = {
    name: "Rice",
    slug: "rice",
    description: null,
    imageUrl: null,
    categoryId: null,
    brandId: null,
    enabled: true,
    purchasePrice: 100,
    salePrice: 120,
    mrp: 150,
  };
  assert.equal(sellerProductPayloadSchema.safeParse(payload).success, true);
  assert.equal(
    sellerProductPayloadSchema.safeParse({ ...payload, salePrice: 99 }).success,
    false,
  );
});


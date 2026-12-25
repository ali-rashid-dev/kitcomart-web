import { z } from "zod";
import { slugify } from "@/validations/product";

const amountSchema = z.coerce
  .number()
  .finite()
  .min(0)
  .max(10_000_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, {
    message: "Amount can have at most 2 decimal places",
  });

const salePriceSchema = amountSchema.min(0.01, "Sale price must be greater than zero");

const sellerVariantSchema = z.object({
  id: z.string().min(1).optional(),
  sku: z.string().trim().min(1).max(100).transform((value) => value.toUpperCase()),
  attributes: z.record(z.string().trim().min(1), z.string().trim().min(1))
    .refine((attributes) => Object.keys(attributes).length > 0, "Add at least one variant attribute"),
  purchasePrice: amountSchema,
  salePrice: salePriceSchema,
  mrp: salePriceSchema,
  imageUrl: z.string().trim().nullable().optional(),
  isActive: z.boolean().default(true),
}).superRefine((variant, ctx) => {
  if (variant.purchasePrice > variant.salePrice) {
    ctx.addIssue({
      code: "custom",
      path: ["purchasePrice"],
      message: "Purchase price cannot exceed sale price",
    });
  }
  if (variant.salePrice > variant.mrp) {
    ctx.addIssue({
      code: "custom",
      path: ["salePrice"],
      message: "Sale price cannot exceed MRP",
    });
  }
});

export const sellerProductSubmissionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().optional().transform((value) => value ? slugify(value) : undefined),
  description: z.string().max(1000).nullable().optional(),
  imageUrl: z.string().trim().nullable().optional(),
  categoryId: z.string().trim().nullable().optional(),
  brandId: z.string().trim().nullable().optional(),
  enabled: z.boolean().default(true),
  variantsEnabled: z.boolean().default(false),
  purchasePrice: amountSchema.optional(),
  salePrice: salePriceSchema.optional(),
  mrp: salePriceSchema.optional(),
  variants: z.array(sellerVariantSchema).max(100).default([]),
}).superRefine((product, ctx) => {
  if (product.variantsEnabled) {
    if (product.variants.length === 0 || !product.variants.some((variant) => variant.isActive)) {
      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "Add at least one active variant",
      });
    }
    const skus = new Set<string>();
    const combinations = new Set<string>();
    product.variants.forEach((variant, index) => {
      if (skus.has(variant.sku)) {
        ctx.addIssue({ code: "custom", path: ["variants", index, "sku"], message: "Variant SKUs must be unique" });
      }
      skus.add(variant.sku);
      const combination = JSON.stringify(Object.entries(variant.attributes)
        .map(([key, value]) => [key.trim().toLowerCase(), value.trim().toLowerCase()])
        .sort(([left], [right]) => left.localeCompare(right)));
      if (combinations.has(combination)) {
        ctx.addIssue({ code: "custom", path: ["variants", index, "attributes"], message: "Variant options must be unique" });
      }
      combinations.add(combination);
    });
    return;
  }

  if (product.purchasePrice === undefined || product.salePrice === undefined || product.mrp === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["purchasePrice"],
      message: "Purchase price, sale price, and MRP are required for a simple product",
    });
    return;
  }
  if (product.purchasePrice > product.salePrice) {
    ctx.addIssue({
      code: "custom",
      path: ["purchasePrice"],
      message: "Purchase price cannot exceed sale price",
    });
  }
  if (product.salePrice > product.mrp) {
    ctx.addIssue({
      code: "custom",
      path: ["salePrice"],
      message: "Sale price cannot exceed MRP",
    });
  }
});

const priceSchema = z.number().finite().min(0).max(10_000_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8);
const savedVariantSchema = z.object({
  id: z.string().min(1).optional(),
  sku: z.string().trim().min(1).max(100),
  attributes: z.record(z.string(), z.string()),
  purchasePrice: priceSchema,
  salePrice: priceSchema,
  mrp: priceSchema,
  imageUrl: z.string().nullable(),
  isActive: z.boolean(),
});

export const sellerProductPayloadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(150),
  description: z.string().nullable(),
  imageUrl: z.string().nullable(),
  categoryId: z.string().nullable(),
  brandId: z.string().nullable(),
  enabled: z.boolean(),
  variantsEnabled: z.boolean(),
  purchasePrice: priceSchema,
  salePrice: priceSchema,
  mrp: priceSchema,
  variants: z.array(savedVariantSchema).max(100),
}).superRefine((product, ctx) => {
  if (product.purchasePrice > product.salePrice) {
    ctx.addIssue({ code: "custom", path: ["purchasePrice"], message: "Purchase price cannot exceed sale price" });
  }
  if (product.salePrice > product.mrp) {
    ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed MRP" });
  }
  if (product.variantsEnabled && (product.variants.length === 0 || !product.variants.some((variant) => variant.isActive))) {
    ctx.addIssue({ code: "custom", path: ["variants"], message: "At least one active variant is required" });
  }
  product.variants.forEach((variant, index) => {
    if (variant.purchasePrice > variant.salePrice) {
      ctx.addIssue({ code: "custom", path: ["variants", index, "purchasePrice"], message: "Purchase price cannot exceed sale price" });
    }
    if (variant.salePrice > variant.mrp) {
      ctx.addIssue({ code: "custom", path: ["variants", index, "salePrice"], message: "Sale price cannot exceed MRP" });
    }
  });
});

export type SellerProductSubmissionInput = z.infer<typeof sellerProductSubmissionSchema>;
export type SellerProductPayload = z.infer<typeof sellerProductPayloadSchema>;


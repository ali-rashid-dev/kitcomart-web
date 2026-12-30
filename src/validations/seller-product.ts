import { z } from "zod";
import { MAX_URL_LENGTH, slugify } from "@/validations/product";

const amountSchema = z.coerce
  .number()
  .finite()
  .min(0)
  .max(10_000_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8, {
    message: "Amount can have at most 2 decimal places",
  });

const salePriceSchema = amountSchema.min(0.01, "Sale price must be greater than zero");

export const sellerProductSubmissionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().optional().transform((value) => value ? slugify(value) : undefined),
  description: z.string().max(1000).nullable().optional(),
  imageUrl: z.string().trim().max(MAX_URL_LENGTH).nullable().optional(),
  categoryId: z.string().trim().nullable().optional(),
  brandId: z.string().trim().nullable().optional(),
  enabled: z.boolean().default(true),
  purchasePrice: amountSchema,
  salePrice: salePriceSchema,
  mrp: salePriceSchema,
}).superRefine((product, ctx) => {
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

export const sellerProductPayloadSchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(150),
  description: z.string().nullable(),
  imageUrl: z.string().max(MAX_URL_LENGTH).nullable(),
  categoryId: z.string().nullable(),
  brandId: z.string().nullable(),
  enabled: z.boolean(),
  purchasePrice: priceSchema,
  salePrice: priceSchema,
  mrp: priceSchema,
}).superRefine((product, ctx) => {
  if (product.purchasePrice > product.salePrice) {
    ctx.addIssue({ code: "custom", path: ["purchasePrice"], message: "Purchase price cannot exceed sale price" });
  }
  if (product.salePrice > product.mrp) {
    ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed MRP" });
  }
});

export type SellerProductSubmissionInput = z.infer<typeof sellerProductSubmissionSchema>;
export type SellerProductPayload = z.infer<typeof sellerProductPayloadSchema>;

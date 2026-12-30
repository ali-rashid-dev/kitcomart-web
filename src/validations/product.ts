import { z } from "zod";

export const MAX_URL_LENGTH = 2048;

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

function parseSalePrice(val: string | number | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "number") return val;

  const trimmed = val.trim();
  if (trimmed === "") return null;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) return Number.NaN;

  return Number(trimmed);
}

export const createProductSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Product name is required")
    .max(100, "Product name cannot exceed 100 characters"),
  slug: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? slugify(val) : undefined))
    .refine(
      (val) => val === undefined || `https://kitcomart.com/products/${val}`.length <= MAX_URL_LENGTH,
      "Generated canonical URL cannot exceed 2048 characters",
    ),
  description: z
    .string()
    .max(1000, "Description cannot exceed 1000 characters")
    .nullable()
    .optional(),
  price: z
    .union([z.number(), z.string()])
    .transform((val) => (typeof val === "string" ? parseFloat(val) : val))
    .pipe(
      z
        .number()
        .positive("Price must be greater than 0")
        .min(1, "Price must be at least Rs 1")
        .max(10000000, "Price cannot exceed Rs 10,000,000")
    ),
  purchasePrice: z
    .union([z.number(), z.string(), z.null()])
    .transform(parseSalePrice)
    .refine(
      (val) => val === null || (typeof val === "number" && val >= 0 && val <= 10000000),
      { message: "Purchase price must be between Rs 0 and Rs 10,000,000" }
    )
    .optional(),
  salePrice: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform(parseSalePrice)
    .refine(
      (val) => val === null || (typeof val === "number" && val >= 0 && val <= 10000000),
      { message: "Sale price must be between Rs 0 and Rs 10,000,000" }
    ),
  imageUrl: z.string().max(MAX_URL_LENGTH).nullable().optional(),
  seoTitle: z.string().max(70).nullable().optional(),
  metaDescription: z.string().max(160).nullable().optional(),
  focusKeyword: z.string().max(100).nullable().optional(),
  canonicalUrl: z.string().max(MAX_URL_LENGTH).nullable().optional(),
  ogTitle: z.string().max(70).nullable().optional(),
  ogDescription: z.string().max(160).nullable().optional(),
  ogImage: z.string().max(MAX_URL_LENGTH).nullable().optional(),
  enabled: z.boolean().optional().default(true),
  brandId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
});

export const updateProductSchema = z.object({
  id: z.string().min(1, "Product ID is required"),
  name: z
    .string()
    .trim()
    .min(1, "Product name cannot be empty")
    .max(100, "Product name cannot exceed 100 characters")
    .optional(),
  slug: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? slugify(val) : undefined))
    .refine(
      (val) => val === undefined || `https://kitcomart.com/products/${val}`.length <= MAX_URL_LENGTH,
      "Generated canonical URL cannot exceed 2048 characters",
    ),
  description: z
    .string()
    .max(1000, "Description cannot exceed 1000 characters")
    .nullable()
    .optional(),
  price: z
    .union([z.number(), z.string()])
    .transform((val) => (typeof val === "string" ? parseFloat(val) : val))
    .pipe(
      z
        .number()
        .positive("Price must be greater than 0")
        .min(1, "Price must be at least Rs 1")
        .max(10000000, "Price cannot exceed Rs 10,000,000")
    )
    .optional(),
  purchasePrice: z
    .union([z.number(), z.string(), z.null()])
    .transform(parseSalePrice)
    .refine(
      (val) => val === null || (typeof val === "number" && val >= 0 && val <= 10000000),
      { message: "Purchase price must be between Rs 0 and Rs 10,000,000" }
    )
    .optional(),
  salePrice: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform(parseSalePrice)
    .refine(
      (val) => val === null || (typeof val === "number" && val >= 0 && val <= 10000000),
      { message: "Sale price must be between Rs 0 and Rs 10,000,000" }
    )
    .optional(),
  imageUrl: z.string().max(MAX_URL_LENGTH).nullable().optional(),
  seoTitle: z.string().max(70).nullable().optional(),
  metaDescription: z.string().max(160).nullable().optional(),
  focusKeyword: z.string().max(100).nullable().optional(),
  canonicalUrl: z.string().max(MAX_URL_LENGTH).nullable().optional(),
  ogTitle: z.string().max(70).nullable().optional(),
  ogDescription: z.string().max(160).nullable().optional(),
  ogImage: z.string().max(MAX_URL_LENGTH).nullable().optional(),
  enabled: z.boolean().optional(),
  brandId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
});

export const toggleProductStatusSchema = z.object({
  id: z.string().min(1, "Product ID is required"),
  enabled: z.boolean({ message: "Status boolean is required" }),
});

export const productQuerySchema = z.object({
  search: z.string().optional().default(""),
  categoryId: z.string().optional().default(""),
  brandId: z.string().optional().default(""),
  status: z.enum(["all", "active", "inactive"]).optional().default("all"),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(10),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ToggleProductStatusInput = z.infer<typeof toggleProductStatusSchema>;
export type ProductQueryParams = z.infer<typeof productQuerySchema>;

export function getFieldErrors<TSchema extends z.ZodTypeAny>(schema: TSchema, values: unknown) {
  const result = schema.safeParse(values);

  if (result.success) {
    return {} as Record<string, string>;
  }

  return result.error.issues.reduce<Record<string, string>>((acc, issue) => {
    const field = issue.path.join(".");
    if (field) {
      acc[field] = issue.message;
    }
    return acc;
  }, {});
}

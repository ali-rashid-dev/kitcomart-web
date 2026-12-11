import { z } from "zod";

function positiveIntegerQuery(defaultValue: number, maximum: number) {
  return z.preprocess(
    (value) => value === undefined || value === "" ? String(defaultValue) : value,
    z.string()
      .regex(/^\d+$/, "Must be a whole number")
      .transform(Number)
      .pipe(z.number().int().min(1).max(maximum))
  );
}

const optionalText = (maximum: number) => z.preprocess(
  (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().trim().max(maximum).optional()
);

const priceQuery = z.preprocess(
  (value) => value === "" ? undefined : value,
  z.string()
    .regex(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/, "Use a price with up to two decimal places")
    .refine((value) => Number(value) <= 10_000_000, "Price is too large")
    .optional()
);

export const categoryListQuerySchema = z.object({
  search: optionalText(100),
});

export const productListQuerySchema = z.object({
  search: optionalText(100),
  category: optionalText(100),
  brand: optionalText(100),
  minPrice: priceQuery,
  maxPrice: priceQuery,
  sort: z.enum(["newest", "name_asc", "price_asc", "price_desc"]).default("newest"),
  page: positiveIntegerQuery(1, 10_000),
  limit: positiveIntegerQuery(20, 100),
}).superRefine((query, context) => {
  if (query.minPrice && query.maxPrice && Number(query.minPrice) > Number(query.maxPrice)) {
    context.addIssue({
      code: "custom",
      path: ["maxPrice"],
      message: "maxPrice must be greater than or equal to minPrice",
    });
  }
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
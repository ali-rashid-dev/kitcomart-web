import prisma from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

export type ProductWithBrandAndCategory = Prisma.ProductGetPayload<{
  include: {
    brand: true;
    category: true;
  };
}>;

export async function listReferencedProductImageUrls(): Promise<(string | null)[]> {
  const [products, submissions] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { imageUrl: true },
    }),
    prisma.productSubmission.findMany({
      where: { status: "PENDING", deletedAt: null },
      select: { payload: true },
    }),
  ]);
  const urls: (string | null)[] = products.map((product) => product.imageUrl);
  for (const submission of submissions) {
    if (!submission.payload || typeof submission.payload !== "object" || Array.isArray(submission.payload)) continue;
    const payload = submission.payload as { imageUrl?: unknown };
    if (typeof payload.imageUrl === "string") urls.push(payload.imageUrl);
  }
  return urls;
}

const customerProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  salePrice: true,
  imageUrl: true,
  seoTitle: true,
  metaDescription: true,
  focusKeyword: true,
  canonicalUrl: true,
  ogTitle: true,
  ogDescription: true,
  ogImage: true,
  enabled: true,
  brandId: true,
  brand: true,
  categoryId: true,
  category: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

export type CustomerProductWithBrandAndCategory = Prisma.ProductGetPayload<{
  select: typeof customerProductSelect;
}>;

const productRelations = {
  brand: true,
  category: true,
};

// ──────────────────────────────────────────────────────────
//  Customer Queries — MUST respect Brand enabled status
// ──────────────────────────────────────────────────────────

/**
 * Filter condition for customer-facing product queries.
 * Only returns active products whose associated brand (if any) is enabled.
 */
export const customerProductVisibilityWhere: Prisma.ProductWhereInput = {
  enabled: true,
  isPublished: true,
  deletedAt: null,
  OR: [
    { brandId: null },
    { brand: { enabled: true } },
  ],
};

export type CustomerProductQuery = {
  categoryId?: string;
  brandId?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  take?: number;
  skip?: number;
  sort?: "newest" | "name_asc" | "price_asc" | "price_desc";
};

function buildCustomerProductWhere(params: CustomerProductQuery = {}): Prisma.ProductWhereInput {
  const searchValue = params.search?.trim();
  const searchPredicate: Prisma.ProductWhereInput = searchValue
    ? {
        OR: [
          { name: { contains: searchValue, mode: "insensitive" as const } },
          { description: { contains: searchValue, mode: "insensitive" as const } },
        ],
      }
    : {};
  const priceRange = params.minPrice !== undefined || params.maxPrice !== undefined
    ? {
        ...(params.minPrice !== undefined ? { gte: params.minPrice } : {}),
        ...(params.maxPrice !== undefined ? { lte: params.maxPrice } : {}),
      }
    : null;

  return {
    AND: [
      customerProductVisibilityWhere,
      ...(params.categoryId ? [{ categoryId: params.categoryId }] : []),
      ...(params.brandId ? [{ brandId: params.brandId }] : []),
      ...(searchValue ? [searchPredicate] : []),
      ...(priceRange ? [{ price: priceRange }] : []),
    ],
  };
}

function customerProductOrderBy(sort: CustomerProductQuery["sort"]): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "name_asc":
      return [{ name: "asc" }, { id: "asc" }];
    case "price_asc":
      return [{ price: "asc" }, { id: "asc" }];
    case "price_desc":
      return [{ price: "desc" }, { id: "asc" }];
    default:
      return [{ createdAt: "desc" }, { id: "desc" }];
  }
}

export async function listCustomerProducts(params: CustomerProductQuery = {}): Promise<CustomerProductWithBrandAndCategory[]> {
  return prisma.product.findMany({
    where: buildCustomerProductWhere(params),
    select: customerProductSelect,
    orderBy: customerProductOrderBy(params.sort),
    ...(params.take !== undefined ? { take: params.take } : {}),
    ...(params.skip !== undefined ? { skip: params.skip } : {}),
  });
}

export async function findCustomerProductById(id: string): Promise<CustomerProductWithBrandAndCategory | null> {
  return prisma.product.findFirst({
    where: {
      id,
      ...customerProductVisibilityWhere,
    },
    select: customerProductSelect,
  });
}

export async function findCustomerProductBySlug(slug: string): Promise<CustomerProductWithBrandAndCategory | null> {
  return prisma.product.findFirst({
    where: {
      slug: { equals: slug, mode: "insensitive" },
      ...customerProductVisibilityWhere,
    },
    select: customerProductSelect,
  });
}

export async function countCustomerProducts(params: CustomerProductQuery = {}): Promise<number> {
  return prisma.product.count({
    where: buildCustomerProductWhere(params),
  });
}

// ──────────────────────────────────────────────────────────
//  Admin Queries — Returns all products (including disabled brands)
// ──────────────────────────────────────────────────────────
export async function listAdminProducts(params?: {
  categoryId?: string;
  brandId?: string;
  search?: string;
  enabled?: boolean;
  take?: number;
  skip?: number;
}): Promise<ProductWithBrandAndCategory[]> {
  const searchValue = params?.search?.trim();
  const searchPredicate: Prisma.ProductWhereInput = searchValue
    ? {
        OR: [
          { name: { contains: searchValue, mode: "insensitive" } },
          { description: { contains: searchValue, mode: "insensitive" } },
          { slug: { contains: searchValue, mode: "insensitive" } },
          { brand: { name: { contains: searchValue, mode: "insensitive" } } },
        ],
      }
    : {};

  const where: Prisma.ProductWhereInput = {
    AND: [
      ...(params?.categoryId ? [{ categoryId: params.categoryId }] : []),
      ...(params?.brandId ? [{ brandId: params.brandId }] : []),
      ...(params?.enabled !== undefined ? [{ enabled: params.enabled }] : []),
      ...(searchValue ? [searchPredicate] : []),
    ],
  };

  return prisma.product.findMany({
    where,
    include: productRelations,
    orderBy: { createdAt: "desc" },
    ...(params?.take ? { take: params.take } : {}),
    ...(params?.skip ? { skip: params.skip } : {}),
  });
}

export async function countAdminProducts(params?: {
  categoryId?: string;
  brandId?: string;
  search?: string;
  enabled?: boolean;
}): Promise<number> {
  const searchValue = params?.search?.trim();
  const searchPredicate: Prisma.ProductWhereInput = searchValue
    ? {
        OR: [
          { name: { contains: searchValue, mode: "insensitive" } },
          { description: { contains: searchValue, mode: "insensitive" } },
          { slug: { contains: searchValue, mode: "insensitive" } },
          { brand: { name: { contains: searchValue, mode: "insensitive" } } },
        ],
      }
    : {};

  const where: Prisma.ProductWhereInput = {
    AND: [
      ...(params?.categoryId ? [{ categoryId: params.categoryId }] : []),
      ...(params?.brandId ? [{ brandId: params.brandId }] : []),
      ...(params?.enabled !== undefined ? [{ enabled: params.enabled }] : []),
      ...(searchValue ? [searchPredicate] : []),
    ],
  };

  return prisma.product.count({ where });
}

export async function findAdminProductById(id: string): Promise<ProductWithBrandAndCategory | null> {
  return prisma.product.findUnique({
    where: { id },
    include: productRelations,
  });
}

export async function checkDuplicateProductSlug(
  slug: string,
  excludeId?: string
): Promise<boolean> {
  const existing = await prisma.product.findFirst({
    where: {
      slug: { equals: slug, mode: "insensitive" },
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true },
  });
  return Boolean(existing);
}

// ──────────────────────────────────────────────────────────
//  Product Mutations
// ──────────────────────────────────────────────────────────
export async function createProduct(data: {
  name: string;
  slug: string;
  description?: string | null;
  price: number | Prisma.Decimal;
  purchasePrice?: number | Prisma.Decimal | null;
  salePrice?: number | Prisma.Decimal | null;
  imageUrl?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  enabled?: boolean;
  brandId?: string | null;
  categoryId?: string | null;
}): Promise<ProductWithBrandAndCategory> {
  return prisma.product.create({
    data: {
      name: data.name,
      slug: data.slug,
      description: data.description ?? null,
      price: data.price,
      purchasePrice: data.purchasePrice ?? null,
      salePrice: data.salePrice ?? null,
      imageUrl: data.imageUrl ?? null,
      seoTitle: data.seoTitle ?? null,
      metaDescription: data.metaDescription ?? null,
      focusKeyword: data.focusKeyword ?? null,
      canonicalUrl: data.canonicalUrl ?? null,
      ogTitle: data.ogTitle ?? null,
      ogDescription: data.ogDescription ?? null,
      ogImage: data.ogImage ?? null,
      enabled: data.enabled ?? true,
      brandId: data.brandId ?? null,
      categoryId: data.categoryId ?? null,
    },
    include: productRelations,
  });
}

export async function updateProduct(
  id: string,
  data: {
    name?: string;
    slug?: string;
    description?: string | null;
    price?: number | Prisma.Decimal;
    purchasePrice?: number | Prisma.Decimal | null;
    salePrice?: number | Prisma.Decimal | null;
    imageUrl?: string | null;
    seoTitle?: string | null;
    metaDescription?: string | null;
    focusKeyword?: string | null;
    canonicalUrl?: string | null;
    ogTitle?: string | null;
    ogDescription?: string | null;
    ogImage?: string | null;
    enabled?: boolean;
    brandId?: string | null;
    categoryId?: string | null;
  }
): Promise<ProductWithBrandAndCategory> {
  return prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.slug !== undefined && { slug: data.slug }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.price !== undefined && { price: data.price }),
        ...(data.purchasePrice !== undefined && { purchasePrice: data.purchasePrice }),
        ...(data.salePrice !== undefined && { salePrice: data.salePrice }),
        ...(data.imageUrl !== undefined && { imageUrl: data.imageUrl }),
        ...(data.seoTitle !== undefined && { seoTitle: data.seoTitle }),
        ...(data.metaDescription !== undefined && { metaDescription: data.metaDescription }),
        ...(data.focusKeyword !== undefined && { focusKeyword: data.focusKeyword }),
        ...(data.canonicalUrl !== undefined && { canonicalUrl: data.canonicalUrl }),
        ...(data.ogTitle !== undefined && { ogTitle: data.ogTitle }),
        ...(data.ogDescription !== undefined && { ogDescription: data.ogDescription }),
        ...(data.ogImage !== undefined && { ogImage: data.ogImage }),
        ...(data.enabled !== undefined && { enabled: data.enabled }),
        ...(data.brandId !== undefined && { brandId: data.brandId }),
        ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
      },
      include: productRelations,
    });
}

export async function deleteProduct(id: string): Promise<ProductWithBrandAndCategory> {
  return prisma.product.delete({
    where: { id },
    include: productRelations,
  });
}

export async function toggleProductStatus(
  id: string,
  enabled: boolean
): Promise<ProductWithBrandAndCategory> {
  return prisma.product.update({
    where: { id },
    data: { enabled },
    include: productRelations,
  });
}

export async function getAdminProductStats(): Promise<{
  total: number;
  active: number;
  inactive: number;
}> {
  const [total, active, inactive] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { enabled: true } }),
    prisma.product.count({ where: { enabled: false } }),
  ]);

  return { total, active, inactive };
}

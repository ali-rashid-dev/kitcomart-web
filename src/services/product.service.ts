import {
  deleteUploadThingFiles,
  getUnreferencedUploadThingFiles,
} from "@/lib/uploadthing-server";
import {
  listCustomerProducts,
  findCustomerProductById,
  findCustomerProductBySlug,
  countCustomerProducts,
  listAdminProducts,
  countAdminProducts,
  findAdminProductById,
  checkDuplicateProductSlug,
  createProduct as dbCreateProduct,
  updateProduct as dbUpdateProduct,
  deleteProduct as dbDeleteProduct,
  toggleProductStatus as dbToggleProduct,
  getAdminProductStats as dbGetAdminProductStats,
  type ProductWithBrandAndCategory,
  type CustomerProductWithBrandAndCategory,
  type CustomerProductQuery,
} from "@/repositories/product.repository";
import {
  slugify,
  type CreateProductInput,
  type UpdateProductInput,
  type ProductQueryParams,
} from "@/validations/product";

// ──────────────────────────────────────────────────────────
//  Error classes
// ──────────────────────────────────────────────────────────
export class ProductSlugConflictError extends Error {
  constructor(slug: string) {
    super(`A product with the slug "${slug}" already exists.`);
    this.name = "ProductSlugConflictError";
  }
}

export class ProductVariantConflictError extends Error {
  constructor() {
    super("A variant SKU or attribute combination already exists.");
    this.name = "ProductVariantConflictError";
  }
}

export class ProductNotFoundError extends Error {
  constructor(id: string) {
    super(`Product "${id}" was not found.`);
    this.name = "ProductNotFoundError";
  }
}

// ──────────────────────────────────────────────────────────
//  Paginated result type
// ──────────────────────────────────────────────────────────
export type PaginatedProducts = {
  items: ProductWithBrandAndCategory[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

// ──────────────────────────────────────────────────────────
//  Customer Queries
// ──────────────────────────────────────────────────────────
export async function getCustomerProducts(params?: CustomerProductQuery): Promise<CustomerProductWithBrandAndCategory[]> {
  return listCustomerProducts(params);
}

export async function getCustomerProductById(id: string): Promise<CustomerProductWithBrandAndCategory | null> {
  return findCustomerProductById(id);
}

export async function getCustomerProductBySlug(slug: string): Promise<CustomerProductWithBrandAndCategory | null> {
  return findCustomerProductBySlug(slug);
}

export async function getCustomerProductsCount(params?: CustomerProductQuery): Promise<number> {
  return countCustomerProducts(params);
}

// ──────────────────────────────────────────────────────────
//  Admin Queries
// ──────────────────────────────────────────────────────────
export async function getAdminProducts(
  params: ProductQueryParams = {
    search: "",
    categoryId: "",
    brandId: "",
    status: "all",
    page: 1,
    limit: 10,
  }
): Promise<PaginatedProducts> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 10;
  const skip = (page - 1) * limit;

  const enabled =
    params.status === "active" ? true : params.status === "inactive" ? false : undefined;

  const [items, totalItems] = await Promise.all([
    listAdminProducts({
      search: params.search,
      categoryId: params.categoryId || undefined,
      brandId: params.brandId || undefined,
      enabled,
      take: limit,
      skip,
    }),
    countAdminProducts({
      search: params.search,
      categoryId: params.categoryId || undefined,
      brandId: params.brandId || undefined,
      enabled,
    }),
  ]);

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return {
    items,
    totalItems,
    totalPages,
    currentPage: page,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

export async function getAdminProductById(id: string): Promise<ProductWithBrandAndCategory | null> {
  return findAdminProductById(id);
}

export async function getProductStats(): Promise<{
  total: number;
  active: number;
  inactive: number;
}> {
  return dbGetAdminProductStats();
}

// ──────────────────────────────────────────────────────────
//  Admin Mutations
// ──────────────────────────────────────────────────────────
export async function createProductService(
  input: CreateProductInput
): Promise<ProductWithBrandAndCategory> {
  const slug = input.slug && input.slug.trim() !== "" ? input.slug : slugify(input.name);

  if (await checkDuplicateProductSlug(slug)) {
    throw new ProductSlugConflictError(slug);
  }

  try {
    return await dbCreateProduct({
      name: input.name,
      slug,
      description: input.description ?? null,
      price: input.price,
      purchasePrice: input.purchasePrice ?? null,
      salePrice: input.salePrice ?? null,
      imageUrl: input.imageUrl ?? null,
      enabled: input.enabled ?? true,
      variantsEnabled: input.variantsEnabled ?? false,
      variants: input.variants,
      brandId: input.brandId ?? null,
      categoryId: input.categoryId ?? null,
    });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "P2002"
    ) {
      const target = "meta" in err && typeof err.meta === "object" && err.meta !== null && "target" in err.meta
        ? err.meta.target
        : undefined;
      if (Array.isArray(target) && target.some((field) => String(field).includes("sku") || String(field).includes("attributesKey"))) {
        throw new ProductVariantConflictError();
      }
      throw new ProductSlugConflictError(slug);
    }
    throw err;
  }
}

export async function updateProductService(
  input: UpdateProductInput
): Promise<ProductWithBrandAndCategory> {
  const existing = await findAdminProductById(input.id);
  if (!existing) {
    throw new ProductNotFoundError(input.id);
  }

  const finalSlug = input.slug;
  if (input.name && (!input.slug || input.slug === existing.slug)) {
    // If name changed but slug didn't explicitly change, auto-slugify if needed or keep existing
  }

  if (finalSlug && finalSlug !== existing.slug) {
    if (await checkDuplicateProductSlug(finalSlug, input.id)) {
      throw new ProductSlugConflictError(finalSlug);
    }
  }

  let updatedProduct: ProductWithBrandAndCategory;
  try {
    updatedProduct = await dbUpdateProduct(input.id, {
      ...(input.name !== undefined && { name: input.name }),
      ...(finalSlug !== undefined && { slug: finalSlug }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.price !== undefined && { price: input.price }),
      ...(input.purchasePrice !== undefined && { purchasePrice: input.purchasePrice }),
      ...(input.salePrice !== undefined && { salePrice: input.salePrice }),
      ...(input.imageUrl !== undefined && { imageUrl: input.imageUrl }),
      ...(input.enabled !== undefined && { enabled: input.enabled }),
      ...(input.variantsEnabled !== undefined && { variantsEnabled: input.variantsEnabled }),
      ...(input.variants !== undefined && { variants: input.variants }),
      ...(input.brandId !== undefined && { brandId: input.brandId }),
      ...(input.categoryId !== undefined && { categoryId: input.categoryId }),
    });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      err.code === "P2002"
    ) {
      const target = "meta" in err && typeof err.meta === "object" && err.meta !== null && "target" in err.meta
        ? err.meta.target
        : undefined;
      if (Array.isArray(target) && target.some((field) => String(field).includes("sku") || String(field).includes("attributesKey"))) {
        throw new ProductVariantConflictError();
      }
      throw new ProductSlugConflictError(finalSlug ?? existing.slug);
    }
    throw err;
  }

  const obsoleteImageUrls: (string | null | undefined)[] = [];
  if (input.imageUrl !== undefined && input.imageUrl !== existing.imageUrl) {
    obsoleteImageUrls.push(existing.imageUrl);
  }
  if (input.variants !== undefined) {
    for (const oldVariant of existing.variants) {
      const nextVariant = input.variants.find((variant) => variant.id === oldVariant.id);
      if (
        !nextVariant ||
        (nextVariant.imageUrl ?? null) !== oldVariant.imageUrl
      ) {
        obsoleteImageUrls.push(oldVariant.imageUrl);
      }
    }
  }
  if (obsoleteImageUrls.length) {
    await deleteUploadThingFiles(
      getUnreferencedUploadThingFiles(obsoleteImageUrls, [
        updatedProduct.imageUrl,
        ...updatedProduct.variants.map((variant) => variant.imageUrl),
      ]),
    );
  }

  return updatedProduct;
}

export async function deleteProductService(id: string): Promise<ProductWithBrandAndCategory> {
  const existing = await findAdminProductById(id);
  if (!existing) {
    throw new ProductNotFoundError(id);
  }

  const deletedProduct = await dbDeleteProduct(id);

  await deleteUploadThingFiles([
    existing.imageUrl,
    ...existing.variants.map((variant) => variant.imageUrl),
  ]);

  return deletedProduct;
}

export async function toggleProductStatusService(
  id: string,
  enabled: boolean
): Promise<ProductWithBrandAndCategory> {
  const existing = await findAdminProductById(id);
  if (!existing) {
    throw new ProductNotFoundError(id);
  }
  return dbToggleProduct(id, enabled);
}

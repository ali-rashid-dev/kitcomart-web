import { toCatalogProduct } from "@/lib/api/catalog";
import { parseApiQuery, runApiRequest } from "@/lib/api/http";
import { createPaginationMeta } from "@/lib/api/pagination";
import { getCustomerProducts, getCustomerProductsCount } from "@/services/product.service";
import { productListQuerySchema } from "@/validations/api/catalog";

export function GET(request: Request) {
  return runApiRequest(async () => {
    const query = parseApiQuery(
      productListQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams.entries())
    );
    const filters = {
      categoryId: query.category,
      brandId: query.brand,
      search: query.search,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      sort: query.sort,
    };
    const [products, totalItems] = await Promise.all([
      getCustomerProducts({
        ...filters,
        take: query.limit,
        skip: (query.page - 1) * query.limit,
      }),
      getCustomerProductsCount(filters),
    ]);

    return {
      data: products.map(toCatalogProduct),
      meta: { pagination: createPaginationMeta(query.page, query.limit, totalItems) },
    };
  });
}
import { toCatalogCategory } from "@/lib/api/catalog";
import { parseApiQuery, runApiRequest } from "@/lib/api/http";
import { listCustomerCategories } from "@/repositories/category.repository";
import { categoryListQuerySchema } from "@/validations/api/catalog";

export function GET(request: Request) {
  return runApiRequest(async () => {
    const query = parseApiQuery(
      categoryListQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams.entries())
    );
    const categories = await listCustomerCategories({ search: query.search });

    return {
      data: categories.map(toCatalogCategory),
      meta: { totalItems: categories.length },
    };
  });
}
import { toCatalogCategory } from "@/lib/api/catalog";
import { runApiRequest } from "@/lib/api/http";
import { listCustomerCategories } from "@/repositories/category.repository";
import { categoryListQuerySchema } from "@/validations/api/catalog";

export function GET(request: Request) {
  return runApiRequest(async () => {
    const query = categoryListQuerySchema.parse(
      Object.fromEntries(new URL(request.url).searchParams.entries())
    );
    const categories = await listCustomerCategories({ search: query.search });

    return {
      data: categories.map(toCatalogCategory),
      meta: { totalItems: categories.length },
    };
  });
}
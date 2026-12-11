import { toCatalogBanner, toCatalogCategory, toCatalogProduct } from "@/lib/api/catalog";
import { runApiRequest } from "@/lib/api/http";
import { getActiveAdBanners } from "@/repositories/ad-banner.repository";
import { listCustomerCategories } from "@/repositories/category.repository";
import { getCustomerProducts } from "@/services/product.service";

export function GET() {
  return runApiRequest(async () => {
    const [categories, products, banners] = await Promise.all([
      listCustomerCategories({}),
      getCustomerProducts({ take: 20, sort: "newest" }),
      getActiveAdBanners(),
    ]);

    return {
      data: {
        promotionalBanners: banners.map(toCatalogBanner),
        categories: categories.map(toCatalogCategory),
        recentProducts: products.slice(0, 10).map(toCatalogProduct),
        moreToExplore: products.slice(10, 20).map(toCatalogProduct),
      },
    };
  });
}
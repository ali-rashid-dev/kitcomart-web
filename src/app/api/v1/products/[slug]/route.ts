import { toCatalogProduct } from "@/lib/api/catalog";
import { ApiError, runApiRequest } from "@/lib/api/http";
import { getCustomerProductBySlug } from "@/services/product.service";

export function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  return runApiRequest(async () => {
    const { slug } = await params;
    const product = await getCustomerProductBySlug(slug);
    if (!product) {
      throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
    }

    return { data: toCatalogProduct(product) };
  });
}
import type { AdBannerRecord } from "@/repositories/ad-banner.repository";
import type { CustomerCategoryRecord } from "@/repositories/category.repository";
import type { CustomerProductWithBrandAndCategory } from "@/repositories/product.repository";

function formatPrice(value: { toFixed(decimalPlaces: number): string }): string {
  return value.toFixed(2);
}

function getEffectivePrice(
  price: CustomerProductWithBrandAndCategory["price"],
  salePrice: CustomerProductWithBrandAndCategory["salePrice"]
) {
  return salePrice && salePrice.gt(0) && salePrice.lt(price) ? salePrice : price;
}

export function toCatalogCategory(category: CustomerCategoryRecord) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    emoji: category.emoji,
    imageUrl: category.imageUrl,
  };
}

export function toCatalogProduct(product: CustomerProductWithBrandAndCategory) {
  const price = product.price;
  const salePrice = product.salePrice;
  const effectivePrice = getEffectivePrice(price, salePrice);

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    price: formatPrice(price),
    salePrice: salePrice ? formatPrice(salePrice) : null,
    effectivePrice: formatPrice(effectivePrice),
    currency: "PKR",
    imageUrl: product.imageUrl,
    availability: "untracked",
    category: product.category
      ? { id: product.category.id, name: product.category.name, slug: product.category.slug }
      : null,
    brand: product.brand
      ? { id: product.brand.id, name: product.brand.name }
      : null,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export function toCatalogBanner(banner: AdBannerRecord) {
  return {
    id: banner.id,
    imageUrl: banner.imageUrl,
    altText: banner.altText,
    linkUrl: banner.linkUrl,
  };
}
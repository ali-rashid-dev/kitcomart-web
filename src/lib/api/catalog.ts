import type { AdBannerRecord } from "@/repositories/ad-banner.repository";
import type { CustomerCategoryRecord } from "@/repositories/category.repository";
import type { ProductWithBrandAndCategory } from "@/repositories/product.repository";

function formatPrice(value: { toFixed(decimalPlaces: number): string }): string {
  return value.toFixed(2);
}

function getEffectivePrice(
  price: ProductWithBrandAndCategory["price"],
  salePrice: ProductWithBrandAndCategory["salePrice"]
) {
  return salePrice && salePrice.gt(0) && salePrice.lt(price) ? salePrice : price;
}

function toAttributes(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string")
  );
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

export function toCatalogProduct(product: ProductWithBrandAndCategory) {
  const availableVariants = product.variants.filter(
    (variant) => variant.isActive && variant.stockQuantity > 0
  );
  const fromVariant = product.variantsEnabled
    ? availableVariants.reduce<typeof availableVariants[number] | undefined>((lowest, variant) => {
        if (
          !lowest ||
          getEffectivePrice(variant.price, variant.salePrice).lt(
            getEffectivePrice(lowest.price, lowest.salePrice)
          )
        ) {
          return variant;
        }
        return lowest;
      }, undefined)
    : undefined;
  const variants = product.variants.map((variant) => {
    const effectivePrice = getEffectivePrice(variant.price, variant.salePrice);
    return {
      id: variant.id,
      sku: variant.sku,
      attributes: toAttributes(variant.attributes),
      price: formatPrice(variant.price),
      salePrice: variant.salePrice ? formatPrice(variant.salePrice) : null,
      effectivePrice: formatPrice(effectivePrice),
      imageUrl: variant.imageUrl,
      available: variant.isActive && variant.stockQuantity > 0,
    };
  });
  const hasAvailableVariant = availableVariants.length > 0;
  const price = fromVariant?.price ?? product.price;
  const salePrice = fromVariant ? fromVariant.salePrice : product.salePrice;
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
    variantsEnabled: product.variantsEnabled,
    availability: product.variantsEnabled
      ? hasAvailableVariant ? "available" : "unavailable"
      : "untracked",
    category: product.category
      ? { id: product.category.id, name: product.category.name, slug: product.category.slug }
      : null,
    brand: product.brand
      ? { id: product.brand.id, name: product.brand.name }
      : null,
    variants,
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
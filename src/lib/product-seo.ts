import { slugify } from "@/validations/product";

const BASE_URL = "https://kitcomart.com";

export type ProductSeoDefaults = {
  slug: string;
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string | null;
};

export function generateProductSeo(input: {
  name: string;
  slug?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  categoryName?: string | null;
  brandName?: string | null;
}): ProductSeoDefaults {
  const name = input.name.trim();
  const slug = input.slug?.trim() || slugify(name);
  const context = input.brandName || input.categoryName;
  const description = input.description?.trim();
  const seoTitle = `${name} Price in Pakistan | Kitcomart`;
  const ogTitle = `${name} | Kitcomart`;
  const metaDescription = description
    ? `Buy ${name} online from Kitcomart. ${description.slice(0, 85).replace(/\s+\S*$/, "")} Shop quality groceries with convenient delivery.`
    : context
      ? `Buy ${name} online from Kitcomart. Shop quality ${context} groceries with convenient delivery.`
      : `Buy ${name} online from Kitcomart. Shop quality packaged groceries with convenient delivery.`;

  return {
    slug,
    seoTitle: seoTitle.length <= 70 ? seoTitle : seoTitle.slice(0, 70),
    metaDescription: metaDescription.slice(0, 160),
    focusKeyword: name,
    canonicalUrl: `${BASE_URL}/products/${slug}`,
    ogTitle: ogTitle.length <= 70 ? ogTitle : ogTitle.slice(0, 70),
    ogDescription: metaDescription.slice(0, 160),
    ogImage: input.imageUrl || null,
  };
}

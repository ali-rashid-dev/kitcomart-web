import { notFound } from "next/navigation";
import { getSession } from "@/lib/authz";
import { getSellerProductForEdit } from "@/services/seller-product.service";
import { SellerProductForm, type SellerProductFormValues } from "@/components/seller/SellerProductForm";
import { SellerProductServiceError } from "@/services/seller-product.service";
import prisma from "@/lib/prisma";

export default async function EditSellerProductPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.user) return null;
  const { id } = await params;
  let product;
  try {
    product = await getSellerProductForEdit(id, session.user.id);
  } catch (error) {
    if (error instanceof SellerProductServiceError && error.code === "PRODUCT_NOT_FOUND") notFound();
    throw error;
  }

  const initial: SellerProductFormValues = {
    name: product.name,
    slug: product.slug,
    description: product.description ?? "",
    imageUrl: product.imageUrl ?? "",
    categoryId: product.categoryId ?? "",
    brandId: product.brandId ?? "",
    enabled: product.enabled,
    variantsEnabled: product.variantsEnabled,
    purchasePrice: Number(product.purchasePrice ?? 0),
    salePrice: Number(product.salePrice ?? product.price),
    mrp: Number(product.price),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      attributes: variant.attributes,
      purchasePrice: variant.purchasePrice === null ? null : Number(variant.purchasePrice),
      salePrice: Number(variant.salePrice ?? variant.price),
      mrp: Number(variant.price),
      imageUrl: variant.imageUrl ?? "",
      isActive: variant.isActive,
    })),
  };
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
    prisma.brand.findMany({ where: { enabled: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><h1 className="font-display text-3xl">Edit product</h1><p className="mt-2 text-sm text-muted-foreground">Your changes will be submitted for approval. The currently approved version remains live until review.</p></div>
      <SellerProductForm productId={product.id} initial={initial} categories={categories} brands={brands} />
    </div>
  );
}

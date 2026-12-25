import { SellerProductForm } from "@/components/seller/SellerProductForm";
import prisma from "@/lib/prisma";

export default async function NewSellerProductPage() {
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
    prisma.brand.findMany({ where: { enabled: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div><h1 className="font-display text-3xl">New product</h1><p className="mt-2 text-sm text-muted-foreground">Submit your product for administrator verification and publishing.</p></div>
      <SellerProductForm categories={categories} brands={brands} />
    </div>
  );
}

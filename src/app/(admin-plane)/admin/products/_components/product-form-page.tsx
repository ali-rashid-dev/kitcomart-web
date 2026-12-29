"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BrandRecord } from "@/repositories/brand.repository";
import type { CategoryRecord } from "@/repositories/category.repository";
import { slugify } from "@/validations/product";
import { getBrandsAction } from "@/app/(admin-plane)/admin/brands/actions";
import { getCategoriesAction } from "@/app/(admin-plane)/admin/categories/actions";
import {
  createProductAction,
  getAdminProductAction,
  updateProductAction,
  type SerializedProduct,
} from "../actions";

type ProductFormValues = {
  name: string;
  slug: string;
  description: string;
  price: number;
  purchasePrice: number | null;
  salePrice: number | null;
  imageUrl: string;
  enabled: boolean;
  brandId: string;
  categoryId: string;
};

export function ProductFormPage({ productId }: { productId?: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [slugEdited, setSlugEdited] = useState(false);
  const { register, handleSubmit, reset, watch, setValue, formState: { isSubmitting } } = useForm<ProductFormValues>({
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      price: 1,
      purchasePrice: null,
      salePrice: null,
      imageUrl: "",
      enabled: true,
      brandId: "",
      categoryId: "",
    },
  });
  const name = watch("name");

  useEffect(() => {
    void Promise.all([getBrandsAction(), getCategoriesAction()]).then(([brandResult, categoryResult]) => {
      if (brandResult.success) setBrands(brandResult.data.items);
      if (categoryResult.success) setCategories(categoryResult.data.items);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!slugEdited && name) setValue("slug", slugify(name));
  }, [name, setSlugEdited, setValue, slugEdited]);

  useEffect(() => {
    if (!productId) return;
    void getAdminProductAction(productId).then((result) => {
      if (result.success) reset(toFormValues(result.data));
      else toast.error(result.error.message);
    });
  }, [productId, reset]);

  async function onSubmit(values: ProductFormValues) {
    const input = {
      ...values,
      brandId: values.brandId || null,
      categoryId: values.categoryId || null,
      imageUrl: values.imageUrl || null,
      description: values.description || null,
    };
    const result = productId
      ? await updateProductAction({ id: productId, ...input })
      : await createProductAction(input);
    if (result.success) {
      toast.success(productId ? "Product updated." : "Product created.");
      router.push("/admin/products");
      router.refresh();
    } else {
      toast.error(result.error.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={productId ? "Edit product" : "Add product"} description="Manage a simple product." />
      <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>
        <ArrowLeft className="mr-2 size-4" /> Back
      </Button>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 rounded-xl border bg-card p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="name">Name</Label>
            <Input id="name" {...register("name", { required: true })} />
          </div>
          <div>
            <Label htmlFor="slug">URL slug</Label>
            <Input id="slug" {...register("slug")} onChange={(event) => { setSlugEdited(true); setValue("slug", event.target.value); }} />
          </div>
          <div>
            <Label htmlFor="price">MRP</Label>
            <Input id="price" type="number" min="1" step="0.01" {...register("price", { valueAsNumber: true })} />
          </div>
          <div>
            <Label htmlFor="purchasePrice">Purchase price</Label>
            <Input id="purchasePrice" type="number" min="0" step="0.01" {...register("purchasePrice", { setValueAs: (value) => value === "" ? null : Number(value) })} />
          </div>
          <div>
            <Label htmlFor="salePrice">Sale price</Label>
            <Input id="salePrice" type="number" min="0" step="0.01" {...register("salePrice", { setValueAs: (value) => value === "" ? null : Number(value) })} />
          </div>
          <div>
            <Label htmlFor="imageUrl">Image URL</Label>
            <Input id="imageUrl" type="url" {...register("imageUrl")} />
          </div>
          <div>
            <Label htmlFor="brandId">Brand</Label>
            <select id="brandId" {...register("brandId")} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="">No brand</option>
              {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="categoryId">Category</Label>
            <select id="categoryId" {...register("categoryId")} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="">No category</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <Label htmlFor="description">Description</Label>
          <textarea id="description" {...register("description")} className="min-h-28 w-full rounded-md border bg-background p-3" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("enabled")} className="size-4" />
          Active
        </label>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>Cancel</Button>
          <Button type="submit" disabled={isSubmitting || loading}>{isSubmitting ? "Saving..." : "Save product"}</Button>
        </div>
      </form>
    </div>
  );
}

function toFormValues(product: SerializedProduct): ProductFormValues {
  return {
    name: product.name,
    slug: product.slug,
    description: product.description ?? "",
    price: product.price,
    purchasePrice: product.purchasePrice,
    salePrice: product.salePrice,
    imageUrl: product.imageUrl ?? "",
    enabled: product.enabled,
    brandId: product.brandId ?? "",
    categoryId: product.categoryId ?? "",
  };
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowLeft, DollarSign, ImageIcon, Package } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProductImageField } from "@/components/products/ProductImageField";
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
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [referenceLoadError, setReferenceLoadError] = useState<string | null>(null);
  const [referenceRequestVersion, setReferenceRequestVersion] = useState(0);
  const [productLoading, setProductLoading] = useState(Boolean(productId));
  const [productReady, setProductReady] = useState(!productId);
  const [productLoadError, setProductLoadError] = useState<string | null>(null);
  const [productRequestVersion, setProductRequestVersion] = useState(0);
  const [slugEdited, setSlugEdited] = useState(false);
  const latestProductId = useRef(productId);
  latestProductId.current = productId;
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = useForm<ProductFormValues>({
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
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  useEffect(() => {
    setReferenceLoading(true);
    setReferenceLoadError(null);
    void Promise.all([getBrandsAction(), getCategoriesAction()]).then(([brandResult, categoryResult]) => {
      if (!brandResult.success) {
        setReferenceLoadError(brandResult.error.message);
        return;
      }
      if (!categoryResult.success) {
        setReferenceLoadError(categoryResult.error.message);
        return;
      }
      setBrands(brandResult.data.items);
      setCategories(categoryResult.data.items);
    }).catch((error: unknown) => {
      setReferenceLoadError(error instanceof Error ? error.message : "Unable to load form options.");
    }).finally(() => setReferenceLoading(false));
  }, [referenceRequestVersion]);

  useEffect(() => {
    if (!slugEdited && name) setValue("slug", slugify(name));
  }, [name, setSlugEdited, setValue, slugEdited]);

  useEffect(() => {
    if (!productId) return;
    const requestedProductId = productId;
    setProductLoading(true);
    setProductReady(false);
    setProductLoadError(null);
    void getAdminProductAction(productId).then((result) => {
      if (latestProductId.current !== requestedProductId) return;
      if (result.success) {
        setSlugEdited(true);
        reset(toFormValues(result.data));
        setProductReady(true);
      } else {
        setProductLoadError(result.error.message);
        toast.error(result.error.message);
      }
    }).catch((error: unknown) => {
      if (latestProductId.current !== requestedProductId) return;
      const message = error instanceof Error ? error.message : "Unable to load the product.";
      setProductLoadError(message);
      toast.error(message);
    }).finally(() => {
      if (latestProductId.current === requestedProductId) setProductLoading(false);
    });
  }, [productId, productRequestVersion, reset]);

  async function onSubmit(values: ProductFormValues) {
    clearErrors();
    setSubmissionError(null);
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
      setSubmissionError(result.error.message);
      if (result.error.details) {
        Object.entries(result.error.details).forEach(([field, message]) => {
          if (field in values) {
            setError(field as keyof ProductFormValues, { type: "server", message });
          }
        });
      }
      toast.error(result.error.message);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={productId ? "Edit product" : "Add product"} description="Manage a simple product." />
      {productLoadError ? (
        <div className="space-y-3 rounded-xl border bg-card p-5">
          <p className="text-sm text-destructive">{productLoadError}</p>
          <div className="flex gap-3">
            <Button type="button" onClick={() => setProductRequestVersion((version) => version + 1)}>Retry</Button>
            <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>Back to products</Button>
          </div>
        </div>
      ) : referenceLoadError ? (
        <div className="space-y-3 rounded-xl border bg-card p-5">
          <p className="text-sm text-destructive">{referenceLoadError}</p>
          <Button type="button" onClick={() => setReferenceRequestVersion((version) => version + 1)}>Retry</Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <fieldset disabled={referenceLoading || productLoading || !productReady} className="space-y-5">
            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center gap-3 border-b px-5 py-4">
                <Package className="size-5 text-primary" />
                <div>
                  <h2 className="font-semibold">Product details</h2>
                  <p className="text-sm text-muted-foreground">Name and organize the product in your catalog.</p>
                </div>
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="name">Product name <span className="text-destructive">*</span></Label>
                  <Input
                    id="name"
                    autoFocus
                    maxLength={100}
                    placeholder="e.g. Fresh Red Apples"
                    aria-invalid={Boolean(errors.name)}
                    {...register("name", {
                      required: "Product name is required",
                      maxLength: { value: 100, message: "Product name cannot exceed 100 characters" },
                    })}
                  />
                  {errors.name && <p className="mt-1 text-sm text-destructive">{errors.name.message}</p>}
                </div>
                <div>
                  <Label htmlFor="slug">URL slug</Label>
                  <Input
                    id="slug"
                    placeholder="fresh-red-apples"
                    aria-invalid={Boolean(errors.slug)}
                    {...register("slug")}
                    onChange={(event) => {
                      setSlugEdited(true);
                      setValue("slug", event.target.value);
                    }}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">Generated from the name unless you edit it.</p>
                  {errors.slug && <p className="mt-1 text-sm text-destructive">{errors.slug.message}</p>}
                </div>
                <div className="grid grid-cols-2 gap-4">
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
                <div className="sm:col-span-2">
                  <Label htmlFor="description">Description</Label>
                  <textarea
                    id="description"
                    {...register("description", { maxLength: { value: 1000, message: "Description cannot exceed 1000 characters" } })}
                    placeholder="Describe the product, size, ingredients, or important details..."
                    className="min-h-28 w-full rounded-md border bg-background p-3"
                  />
                  <div className="mt-1 flex justify-between gap-3 text-xs text-muted-foreground">
                    <span>Keep useful information concise for customers.</span>
                    <span>{watch("description").length}/1000</span>
                  </div>
                  {errors.description && <p className="mt-1 text-sm text-destructive">{errors.description.message}</p>}
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center gap-3 border-b px-5 py-4">
                <DollarSign className="size-5 text-primary" />
                <div>
                  <h2 className="font-semibold">Pricing</h2>
                  <p className="text-sm text-muted-foreground">Set the retail, sale, and purchase prices.</p>
                </div>
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-3">
                <div>
                  <Label htmlFor="price">Retail price (Rs) <span className="text-destructive">*</span></Label>
                  <Input
                    id="price"
                    type="number"
                    min="1"
                    step="0.01"
                    aria-invalid={Boolean(errors.price)}
                    {...register("price", {
                      valueAsNumber: true,
                      required: "Retail price is required",
                      min: { value: 1, message: "Retail price must be at least Rs 1" },
                    })}
                  />
                  {errors.price && <p className="mt-1 text-sm text-destructive">{errors.price.message}</p>}
                </div>
                <div>
                  <Label htmlFor="salePrice">Sale price (Rs)</Label>
                  <Input
                    id="salePrice"
                    type="number"
                    min="0"
                    step="0.01"
                    aria-invalid={Boolean(errors.salePrice)}
                    {...register("salePrice", { setValueAs: (value) => value === "" ? null : Number(value) })}
                  />
                  {errors.salePrice && <p className="mt-1 text-sm text-destructive">{errors.salePrice.message}</p>}
                </div>
                <div>
                  <Label htmlFor="purchasePrice">Purchase price (Rs)</Label>
                  <Input
                    id="purchasePrice"
                    type="number"
                    min="0"
                    step="0.01"
                    aria-invalid={Boolean(errors.purchasePrice)}
                    {...register("purchasePrice", { setValueAs: (value) => value === "" ? null : Number(value) })}
                  />
                  {errors.purchasePrice && <p className="mt-1 text-sm text-destructive">{errors.purchasePrice.message}</p>}
                </div>
              </div>
            </section>

            <section className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-center gap-3 border-b px-5 py-4">
                <ImageIcon className="size-5 text-primary" />
                <div>
                  <h2 className="font-semibold">Image and visibility</h2>
                  <p className="text-sm text-muted-foreground">Add a clear product image and choose where it appears.</p>
                </div>
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="imageUrl">Product image</Label>
                  <ProductImageField
                    value={watch("imageUrl")}
                    onChange={(value) => setValue("imageUrl", value, { shouldDirty: true })}
                    disabled={referenceLoading || productLoading || !productReady}
                  />
                </div>
                <div className="rounded-lg border bg-muted/30 p-4">
                  <label className="flex items-start gap-3">
                    <input type="checkbox" {...register("enabled")} className="mt-1 size-4" />
                    <span>
                      <span className="font-medium">Active product</span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        Active products can appear in storefront listings and searches.
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            </section>

            {submissionError && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                {submissionError}
              </div>
            )}

            <div className="sticky bottom-4 z-10 flex flex-col-reverse gap-3 rounded-xl border bg-card/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:justify-between sm:items-center">
              <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>
                <ArrowLeft className="mr-2 size-4" /> Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || referenceLoading || productLoading || !productReady}>
                {isSubmitting ? "Saving..." : productId ? "Save changes" : "Create product"}
              </Button>
            </div>
          </fieldset>
        </form>
      )}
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

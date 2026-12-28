"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Image from "next/image";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UploadButton } from "@/lib/uploadthing";
import type { BrandRecord } from "@/repositories/brand.repository";
import type { CategoryRecord } from "@/repositories/category.repository";
import { slugify } from "@/validations/product";
import { getBrandsAction } from "@/app/(admin-plane)/admin/brands/actions";
import { getCategoriesAction } from "@/app/(admin-plane)/admin/categories/actions";
import { getSupportedImageSrc } from "@/lib/image";
import {
  createProductAction,
  getAdminProductAction,
  updateProductAction,
  type SerializedProduct,
} from "../actions";

const variantAttributeFields = [
  ["weight", "Weight"],
  ["color", "Color"],
] as const;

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
  variantsEnabled: boolean;
  variants: {
    id?: string;
    sku: string;
    weight: string;
    color: string;
    attributes: Record<string, string>;
    price: number;
    purchasePrice: number | null;
    salePrice: number | null;
    imageUrl: string;
    isActive: boolean;
  }[];
};

export function ProductFormPage({ productId }: { productId?: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [loadingProduct, setLoadingProduct] = useState(Boolean(productId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [pendingVariantUploads, setPendingVariantUploads] = useState(0);
  const pendingVariantUploadsRef = useRef(0);
  const pendingVariantUploadsByFieldRef = useRef(new Map<string, number>());
  const [manuallyEditedVariantSkus, setManuallyEditedVariantSkus] = useState(() => new Set<string>());

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    reset,
    formState: { errors, isSubmitting },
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
      variantsEnabled: false,
      variants: [],
    },
  });
  const productName = useWatch({ control, name: "name" });
  const { fields, append, remove } = useFieldArray({ control, name: "variants" });
  useEffect(() => {
    const existing = fields
      .filter((field, index) => Boolean(getValues(`variants.${index}.sku`)?.trim()))
      .map((field) => field.id);
    if (existing.length) {
      queueMicrotask(() => setManuallyEditedVariantSkus((current) => new Set([...current, ...existing])));
    }
  }, [fields, getValues]);
  const nameField = register("name", { required: "Product name is required", minLength: 2 });
  const variantsEnabled = useWatch({ control, name: "variantsEnabled" });
  const productImageUrl = useWatch({ control, name: "imageUrl" });
  const variantImageUrls = useWatch({ control, name: "variants" });
  const variantsEnabledField = register("variantsEnabled");

  function updateGeneratedVariantSku(fieldId: string, index: number) {
    if (manuallyEditedVariantSkus.has(fieldId)) return;
    const weight = getValues(`variants.${index}.weight`)?.trim();
    const color = getValues(`variants.${index}.color`)?.trim();
    const sku = slugify([productName || "variant", weight, color].filter(Boolean).join(" ")).toUpperCase();
    setValue(`variants.${index}.sku`, sku, { shouldDirty: true });
  }

  function markVariantUploadSelected(fieldId: string, files: File[]) {
    if (files.length === 0) return;
    pendingVariantUploadsByFieldRef.current.set(
      fieldId,
      (pendingVariantUploadsByFieldRef.current.get(fieldId) ?? 0) + files.length
    );
    pendingVariantUploadsRef.current += files.length;
    setPendingVariantUploads(pendingVariantUploadsRef.current);
  }

  function markVariantUploadFinished(fieldId: string) {
    const pendingForField = pendingVariantUploadsByFieldRef.current.get(fieldId) ?? 0;
    if (pendingForField === 0) return;
    if (pendingForField === 1) {
      pendingVariantUploadsByFieldRef.current.delete(fieldId);
    } else {
      pendingVariantUploadsByFieldRef.current.set(fieldId, pendingForField - 1);
    }
    pendingVariantUploadsRef.current -= 1;
    setPendingVariantUploads(pendingVariantUploadsRef.current);
  }

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const [categoryResult, brandResult, productResult] = await Promise.all([
          getCategoriesAction({ limit: 100 }),
          getBrandsAction({ limit: 100 }),
          productId ? getAdminProductAction(productId) : Promise.resolve(null),
        ]);
        if (!active) return;
        if (!categoryResult.success) throw new Error(categoryResult.error.message);
        if (!brandResult.success) throw new Error(brandResult.error.message);
        setCategories(categoryResult.data.items);
        setBrands(brandResult.data.items);
        if (productResult) {
          if (!productResult.success) throw new Error(productResult.error.message);
          reset(toFormValues(productResult.data));
        }
      } catch (error) {
        console.error("Failed to load product form options:", error);
        const message = error instanceof Error ? error.message : "Failed to load product form.";
        setLoadError(message);
        toast.error(message);
      } finally {
        if (active) {
          setLoadingOptions(false);
          setLoadingProduct(false);
        }
      }
    }
    loadOptions();
    return () => {
      active = false;
    };
  }, [productId, reset]);

  async function onSubmit(values: ProductFormValues) {
    if (pendingVariantUploads > 0) {
      toast.error("Wait for variant image uploads to finish before saving.");
      return;
    }

    const input = {
      name: values.name,
      slug: values.slug || undefined,
      description: values.description || null,
      price: Number(values.price),
      purchasePrice: values.variantsEnabled ? null : values.purchasePrice,
      salePrice: values.salePrice === null || values.salePrice === 0 ? null : Number(values.salePrice),
      imageUrl: values.imageUrl || null,
      enabled: values.enabled,
      brandId: values.brandId || null,
      categoryId: values.categoryId || null,
      variantsEnabled: values.variantsEnabled,
      variants: values.variantsEnabled
        ? values.variants.map((variant) => ({
            ...(variant.id ? { id: variant.id } : {}),
            sku: variant.sku,
            attributes: mergeVariantAttributes(
              variant.attributes,
              Object.fromEntries(
                variantAttributeFields.flatMap(([key, label]) => {
                  const value = variant[key].trim();
                  return value ? [[label, value]] : [];
                })
              ),
            ),
            price: Number(variant.price),
            purchasePrice: variant.purchasePrice === null ? null : Number(variant.purchasePrice),
            salePrice: variant.salePrice ? Number(variant.salePrice) : null,
            imageUrl: variant.imageUrl || null,
            isActive: variant.isActive,
          }))
        : [],
    };
    const result = productId
      ? await updateProductAction({ ...input, id: productId })
      : await createProductAction(input);

    if (!result.success) {
      toast.error(result.error.message);
      if (result.error.details) toast.error(Object.values(result.error.details).join(" · "));
      return;
    }

    toast.success(`Product "${result.data.name}" ${productId ? "updated" : "created"} successfully`);
    router.push(productId ? `/admin/products/${productId}` : "/admin/products");
    router.refresh();
  }

  if (loadingProduct) {
    return <div className="py-16 text-center text-muted-foreground">Loading product...</div>;
  }
  if (productId && loadError) {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <PageHeader title="Unable to edit product" description={loadError} />
        <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>
          <ArrowLeft className="mr-2 size-4" /> Back to Products
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        title={productId ? "Edit Product" : "Add Product"}
        description={productId ? "Update product details and purchase options." : "Add a product and optionally define purchasable variants."}
        actions={
          <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>
            <ArrowLeft className="mr-2 size-4" /> Back to Products
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <section className="grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="product-name">Product name *</Label>
            <Input
              id="product-name"
              {...nameField}
              onChange={(event) => {
                nameField.onChange(event);
                if (!slugManuallyEdited) setValue("slug", slugify(event.target.value));
              }}
              placeholder="Organic Honey"
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-slug">URL slug</Label>
            <Input
              id="product-slug"
              {...register("slug")}
              onChange={(event) => {
                setSlugManuallyEdited(true);
                setValue("slug", slugify(event.target.value));
              }}
              placeholder="organic-honey"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-category">Category</Label>
            <select
              id="product-category"
              {...register("categoryId")}
              disabled={loadingOptions}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-brand">Brand</Label>
            <select
              id="product-brand"
              {...register("brandId")}
              disabled={loadingOptions}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select brand</option>
              {brands.map((brand) => (
                <option key={brand.id} value={brand.id}>{brand.name}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="product-description">Description</Label>
            <textarea
              id="product-description"
              rows={3}
              {...register("description")}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              placeholder="Product details"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="product-image">Image URL</Label>
            <div className="flex flex-wrap items-start gap-3">
              <div className="relative size-28 overflow-hidden rounded-lg border bg-muted">
                {getSupportedImageSrc(productImageUrl) ? (
                  <Image src={getSupportedImageSrc(productImageUrl)!} alt="Product preview" fill sizes="112px" className="object-cover" />
                ) : (
                  <div className="grid size-full place-items-center text-xs text-muted-foreground">Preview</div>
                )}
              </div>
              <div className="min-w-56 flex-1 space-y-2">
                <Input id="product-image" type="url" {...register("imageUrl")} placeholder="https://..." />
                <UploadButton
                  endpoint="productImageUploader"
                  onClientUploadComplete={(result) => {
                    const file = result?.[0];
                    if (file?.serverData.imageUrl) {
                      setValue("imageUrl", file.serverData.imageUrl, { shouldDirty: true, shouldValidate: true });
                      toast.success("Product image uploaded.");
                    }
                  }}
                  onUploadError={(error: Error) => {
                    toast.error(`Upload failed: ${error.message}`);
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Pricing and purchase options</h2>
              <p className="text-sm text-muted-foreground">Add a base price or set prices for product variants.</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                {...variantsEnabledField}
                onChange={(event) => {
                  variantsEnabledField.onChange(event);
                  setValue("variantsEnabled", event.target.checked);
                  if (event.target.checked && fields.length === 0) {
                    append({
                      sku: "",
                      weight: "",
                      color: "",
                      attributes: {},
                      price: 1,
                      purchasePrice: null,
                      salePrice: null,
                      imageUrl: "",
                      isActive: true,
                    });
                  }
                }}
                className="size-4 accent-primary"
              />
              Product has variants
            </label>
          </div>

          {!variantsEnabled && (
            <div className="rounded-lg border border-border bg-muted/20 p-4">
              <h3 className="mb-3 text-sm font-semibold">Base product pricing</h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="product-purchase-price">Purchase price (Rs)</Label>
                  <Input id="product-purchase-price" type="number" min="0" step="0.01" {...register("purchasePrice", { setValueAs: (value) => value === "" ? null : Number(value) })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-sale-price">Sale price (Rs)</Label>
                  <Input
                    id="product-sale-price"
                    type="number"
                    min="0"
                    step="0.01"
                    {...register("salePrice", { setValueAs: (value) => value === "" ? null : Number(value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="product-price">MRP (Rs) *</Label>
                  <Input id="product-price" type="number" min="1" step="0.01" {...register("price", { valueAsNumber: true, min: 1 })} />
                </div>
              </div>
            </div>
          )}

          {variantsEnabled && (
            <div className="space-y-3">
              {fields.map((field, index) => (
                <div key={field.id} className="rounded-lg border border-border bg-muted/10 p-4">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">Variant {index + 1}</h3>
                    <Button type="button" variant="ghost" size="sm" onClick={() => remove(index)} aria-label={`Remove variant ${index + 1}`}>
                      <Trash2 className="mr-2 size-4" /> Remove
                    </Button>
                  </div>
                  <div className="grid gap-4 xl:grid-cols-[1fr_1fr_1fr]">
                    <div className="space-y-2">
                      <Label htmlFor={`variant-sku-${index}`}>SKU *</Label>
                      <Input
                        id={`variant-sku-${index}`}
                        {...register(`variants.${index}.sku`, {
                          required: true,
                          onChange: () => setManuallyEditedVariantSkus((current) => new Set([...current, field.id])),
                        })}
                        placeholder="SKU-001"
                      />
                    </div>
                    {variantAttributeFields.map(([key, label]) => (
                      <div key={key} className="space-y-2">
                        <Label htmlFor={`variant-${key}-${index}`}>{label}</Label>
                        <Input
                          id={`variant-${key}-${index}`}
                          {...register(`variants.${index}.${key}`, {
                            onChange: () => updateGeneratedVariantSku(field.id, index),
                          })}
                          placeholder={label}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor={`variant-purchase-price-${index}`}>Purchase price (Rs)</Label>
                      <Input id={`variant-purchase-price-${index}`} type="number" min="0" step="0.01" {...register(`variants.${index}.purchasePrice`, { setValueAs: (value) => value === "" ? null : Number(value) })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`variant-sale-${index}`}>Sale price (Rs)</Label>
                      <Input id={`variant-sale-${index}`} type="number" min="0" step="0.01" {...register(`variants.${index}.salePrice`, { setValueAs: (value) => value === "" ? null : Number(value) })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`variant-price-${index}`}>MRP (Rs) *</Label>
                      <Input id={`variant-price-${index}`} type="number" min="1" step="0.01" {...register(`variants.${index}.price`, { valueAsNumber: true, min: 1 })} />
                    </div>
                  </div>
                  <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
                    <div className="space-y-2">
                      <Label htmlFor={`variant-image-${index}`}>Variant image URL</Label>
                      <div className="flex items-start gap-3">
                        <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-muted">
                          {getSupportedImageSrc(variantImageUrls?.[index]?.imageUrl) ? (
                            <Image src={getSupportedImageSrc(variantImageUrls?.[index]?.imageUrl)!} alt={`Variant ${index + 1} preview`} fill sizes="80px" className="object-cover" />
                          ) : (
                            <div className="grid size-full place-items-center text-xs text-muted-foreground">Preview</div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          <Input id={`variant-image-${index}`} type="url" {...register(`variants.${index}.imageUrl`)} placeholder="Optional" />
                          <UploadButton
                            key={`variant-image-upload-${index}`}
                            endpoint="productImageUploader"
                            disabled={isSubmitting}
                            onChange={(files) => markVariantUploadSelected(field.id, files)}
                            onClientUploadComplete={(result) => {
                              markVariantUploadFinished(field.id);
                              const currentIndex = fields.findIndex((currentField) => currentField.id === field.id);
                              const file = result?.[0];
                              if (file?.serverData.imageUrl && currentIndex !== -1) {
                                setValue(`variants.${currentIndex}.imageUrl`, file.serverData.imageUrl, { shouldDirty: true, shouldValidate: true });
                                toast.success(`Variant ${currentIndex + 1} image uploaded.`);
                              }
                            }}
                            onUploadError={(error: Error) => {
                              markVariantUploadFinished(field.id);
                              toast.error(`Upload failed: ${error.message}`);
                            }}
                            onUploadAborted={() => markVariantUploadFinished(field.id)}
                          />
                        </div>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 pb-2 text-sm">
                      <input type="checkbox" {...register(`variants.${index}.isActive`)} className="size-4 accent-primary" />
                      Active
                    </label>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => append({
                  sku: "",
                  weight: "",
                  color: "",
                  attributes: {},
                  price: 1,
                  purchasePrice: null,
                  salePrice: null,
                  imageUrl: "",
                  isActive: true,
                })}
              >
                <Plus className="mr-2 size-4" /> Add variant
              </Button>
            </div>
          )}
        </section>

        <section className="flex items-center justify-between rounded-xl border border-border bg-card px-5 py-4">
          <div>
            <h2 className="font-medium">Product status</h2>
            <p className="text-sm text-muted-foreground">Active products are visible to customers.</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register("enabled")} className="size-4 accent-primary" />
            Active
          </label>
        </section>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => router.push("/admin/products")}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting || loadingOptions || pendingVariantUploads > 0}>
            {isSubmitting ? (productId ? "Saving..." : "Creating...") : (productId ? "Save changes" : "Create product")}
          </Button>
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
    variantsEnabled: product.variantsEnabled,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      weight: getVariantAttribute(variant.attributes, "weight"),
      color: getVariantAttribute(variant.attributes, "color"),
      attributes: variant.attributes,
      price: variant.price,
      purchasePrice: variant.purchasePrice,
      salePrice: variant.salePrice,
      imageUrl: variant.imageUrl ?? "",
      isActive: variant.isActive,
    })),
  };
}

function getVariantAttribute(attributes: Record<string, string>, name: string): string {
  const entry = Object.entries(attributes).find(([key]) => key.toLowerCase() === name);
  return entry?.[1] ?? "";
}

function mergeVariantAttributes(
  existing: Record<string, string>,
  controlled: Record<string, string>,
): Record<string, string> {
  const preserved = Object.fromEntries(
    Object.entries(existing).filter(([key]) => !["weight", "color"].includes(key.trim().toLowerCase()))
  );
  return { ...preserved, ...controlled };
}

"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  submitSellerProductAction,
  submitSellerProductEditAction,
} from "@/app/(seller)/seller/actions";
import { slugify } from "@/validations/product";
import { UploadButton } from "@/lib/uploadthing";
import Image from "next/image";
import { getSupportedImageSrc } from "@/lib/image";

export type SellerProductFormValues = {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  categoryId: string;
  brandId: string;
  enabled: boolean;
  variantsEnabled: boolean;
  purchasePrice: number | null;
  salePrice: number;
  mrp: number;
  variants: Array<Record<string, unknown>>;
};

type CatalogOption = { id: string; name: string };
type VariantEditorValue = {
  id?: string;
  sku: string;
  skuManuallyEdited: boolean;
  weight: string;
  color: string;
  legacyAttributes: Record<string, string>;
  purchasePrice: string;
  salePrice: string;
  mrp: string;
  imageUrl: string;
  isActive: boolean;
};

function getAttribute(attributes: Record<string, unknown>, name: string) {
  const entry = Object.entries(attributes).find(([key]) => key.toLowerCase() === name);
  return typeof entry?.[1] === "string" ? entry[1] : "";
}

function toVariantEditor(variant: Record<string, unknown>): VariantEditorValue {
  const attributes = typeof variant.attributes === "object" && variant.attributes !== null
    ? variant.attributes as Record<string, unknown>
    : {};
  return {
    id: typeof variant.id === "string" ? variant.id : undefined,
    sku: typeof variant.sku === "string" ? variant.sku : "",
    skuManuallyEdited: typeof variant.sku === "string" && variant.sku.length > 0,
    weight: getAttribute(attributes, "weight"),
    color: getAttribute(attributes, "color"),
    legacyAttributes: Object.fromEntries(
      Object.entries(attributes).flatMap(([key, value]) =>
        typeof value === "string" && !["weight", "color"].includes(key.toLowerCase())
          ? [[key, value]]
          : []
      ),
    ),
    purchasePrice: variant.purchasePrice === undefined || variant.purchasePrice === null ? "" : String(variant.purchasePrice),
    salePrice: variant.salePrice === undefined ? "" : String(variant.salePrice),
    mrp: variant.mrp === undefined ? "" : String(variant.mrp),
    imageUrl: typeof variant.imageUrl === "string" ? variant.imageUrl : "",
    isActive: variant.isActive !== false,
  };
}

export function SellerProductForm({
  productId,
  initial,
  categories,
  brands,
}: {
  productId?: string;
  initial?: SellerProductFormValues;
  categories: CatalogOption[];
  brands: CatalogOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [variantsEnabled, setVariantsEnabled] = useState(initial?.variantsEnabled ?? false);
  const [productName, setProductName] = useState(initial?.name ?? "");
  const [productSlug, setProductSlug] = useState(initial?.slug ?? "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(initial?.slug));
  const [productImageUrl, setProductImageUrl] = useState(initial?.imageUrl ?? "");
  const [variants, setVariants] = useState<VariantEditorValue[]>(() =>
    (initial?.variants ?? []).map(toVariantEditor),
  );

  function updateVariant(index: number, patch: Partial<VariantEditorValue>) {
    setVariants((current) => current.map((variant, variantIndex) =>
      variantIndex === index ? { ...variant, ...patch } : variant,
    ));
  }

  function addVariant() {
    setVariants((current) => [...current, {
      sku: "",
      skuManuallyEdited: false,
      weight: "",
      color: "",
      legacyAttributes: {},
      purchasePrice: "",
      salePrice: "",
      mrp: "",
      imageUrl: "",
      isActive: true,
    }]);
  }

  function generatedVariantSku(weight: string, color: string) {
    return slugify([productName || "variant", weight, color].filter(Boolean).join(" ")).toUpperCase();
  }

  function updateVariantOption(index: number, patch: Partial<VariantEditorValue>) {
    setVariants((current) => current.map((variant, variantIndex) => {
      if (variantIndex !== index) return variant;
      const next = { ...variant, ...patch };
      if (!next.skuManuallyEdited) {
        next.sku = generatedVariantSku(next.weight, next.color);
      }
      return next;
    }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);

    let variantInput: unknown[] = [];
    if (variantsEnabled) {
      if (variants.length === 0) {
        setError("Add at least one variant.");
        return;
      }
      try {
        variantInput = variants.map((variant) => {
          const attributes = { ...variant.legacyAttributes };
          if (variant.weight.trim()) attributes.Weight = variant.weight.trim();
          if (variant.color.trim()) attributes.Color = variant.color.trim();
          if (Object.keys(attributes).length === 0) {
            throw new Error("Enter a weight or color for each variant.");
          }
          return {
            ...(variant.id ? { id: variant.id } : {}),
            sku: variant.sku,
            attributes,
            purchasePrice: variant.purchasePrice,
            salePrice: variant.salePrice,
            mrp: variant.mrp,
            imageUrl: variant.imageUrl || null,
            isActive: variant.isActive,
          };
        });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Enter valid variant details.");
        return;
      }
    }

    const firstVariant = variantsEnabled ? variantInput[0] as Record<string, unknown> | undefined : undefined;
    const input = {
      name: form.get("name"),
      slug: form.get("slug"),
      description: form.get("description"),
      imageUrl: productImageUrl,
      categoryId: form.get("categoryId"),
      brandId: form.get("brandId"),
      enabled: form.get("enabled") === "on",
      variantsEnabled,
      purchasePrice: variantsEnabled ? firstVariant?.purchasePrice : form.get("purchasePrice"),
      salePrice: variantsEnabled ? firstVariant?.salePrice : form.get("salePrice"),
      mrp: variantsEnabled ? firstVariant?.mrp : form.get("mrp"),
      variants: variantInput,
    };

    startTransition(async () => {
      const result = productId
        ? await submitSellerProductEditAction(productId, input)
        : await submitSellerProductAction(input);
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      router.push("/seller");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-5 shadow-sm">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">
          Product name
          <Input
            name="name"
            required
            maxLength={100}
            value={productName}
            onChange={(event) => {
              setProductName(event.target.value);
              if (!slugManuallyEdited) setProductSlug(slugify(event.target.value));
            }}
          />
        </label>
        <label className="space-y-1 text-sm font-medium">
          URL slug (optional)
          <Input
            name="slug"
            value={productSlug}
            onChange={(event) => {
              setSlugManuallyEdited(true);
              setProductSlug(slugify(event.target.value));
            }}
          />
        </label>
        <label className="space-y-1 text-sm font-medium sm:col-span-2">
          Description
          <textarea name="description" maxLength={1000} defaultValue={initial?.description} className="min-h-24 w-full rounded-md border bg-background p-3" />
        </label>
        <div className="space-y-2 text-sm font-medium">
          <span>Product image</span>
          <div className="flex flex-wrap items-start gap-3">
            <div className="relative size-28 overflow-hidden rounded-lg border bg-muted">
              {getSupportedImageSrc(productImageUrl) ? (
                <Image src={getSupportedImageSrc(productImageUrl)!} alt="Product preview" fill sizes="112px" className="object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-xs text-muted-foreground">Preview</div>
              )}
            </div>
            <div className="min-w-56 flex-1 space-y-2">
              <Input name="imageUrl" type="url" value={productImageUrl} onChange={(event) => setProductImageUrl(event.target.value)} placeholder="Image URL" />
              <UploadButton
                endpoint="productImageUploader"
                onClientUploadComplete={(result) => {
                  const file = result?.[0];
                  if (file?.serverData.imageUrl) setProductImageUrl(file.serverData.imageUrl);
                }}
                onUploadError={(error: Error) => setError(`Image upload failed: ${error.message}`)}
              />
            </div>
          </div>
        </div>
        <label className="space-y-1 text-sm font-medium">
          Category
          <select name="categoryId" defaultValue={initial?.categoryId ?? ""} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="">No category</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className="space-y-1 text-sm font-medium">
          Brand
          <select name="brandId" defaultValue={initial?.brandId ?? ""} className="h-10 w-full rounded-md border bg-background px-3">
            <option value="">No brand</option>
            {brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="enabled" defaultChecked={initial?.enabled ?? true} />
          In stock
        </label>
      </div>

      {!variantsEnabled && (
        <fieldset className="space-y-4 rounded-lg border p-4">
          <legend className="px-1 text-sm font-semibold">Price (Rs)</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="space-y-1 text-sm">Purchase price<Input name="purchasePrice" type="number" min="0" step="0.01" required defaultValue={initial?.purchasePrice ?? undefined} /></label>
            <label className="space-y-1 text-sm">Sale price<Input name="salePrice" type="number" min="0.01" step="0.01" required defaultValue={initial?.salePrice} /></label>
            <label className="space-y-1 text-sm">MRP<Input name="mrp" type="number" min="0.01" step="0.01" required defaultValue={initial?.mrp} /></label>
          </div>
        </fieldset>
      )}

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={variantsEnabled}
          onChange={(event) => setVariantsEnabled(event.target.checked)}
        />
        This product has variants
      </label>

      {variantsEnabled && (
        <fieldset className="space-y-4 rounded-lg border p-4">
          <legend className="px-1 text-sm font-semibold">Variants</legend>
          {variants.map((variant, index) => (
            <div key={variant.id ?? index} className="space-y-3 rounded-lg border bg-background p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Variant {index + 1}</h3>
                <Button type="button" variant="outline" onClick={() => setVariants((current) => current.filter((_, variantIndex) => variantIndex !== index))}>
                  Remove
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">SKU<Input value={variant.sku} onChange={(event) => setVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, sku: event.target.value, skuManuallyEdited: true } : item))} required /></label>
                <div className="space-y-2 text-sm">
                  <span className="font-medium">Variant image</span>
                  <div className="flex items-start gap-3">
                    <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-muted">
                      {getSupportedImageSrc(variant.imageUrl) ? (
                        <Image src={getSupportedImageSrc(variant.imageUrl)!} alt={`Variant ${index + 1} preview`} fill sizes="80px" className="object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center text-xs text-muted-foreground">Preview</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <Input type="url" value={variant.imageUrl} onChange={(event) => updateVariant(index, { imageUrl: event.target.value })} placeholder="Variant image URL" />
                      <UploadButton
                        endpoint="productImageUploader"
                        onClientUploadComplete={(result) => {
                          const file = result?.[0];
                          if (file?.serverData.imageUrl) updateVariant(index, { imageUrl: file.serverData.imageUrl });
                        }}
                        onUploadError={(error: Error) => setError(`Variant image upload failed: ${error.message}`)}
                      />
                    </div>
                  </div>
                </div>
                <label className="space-y-1 text-sm">Purchase price (Rs)<Input type="number" min="0" step="0.01" value={variant.purchasePrice} onChange={(event) => updateVariant(index, { purchasePrice: event.target.value })} required /></label>
                <label className="space-y-1 text-sm">Sale price (Rs)<Input type="number" min="0.01" step="0.01" value={variant.salePrice} onChange={(event) => updateVariant(index, { salePrice: event.target.value })} required /></label>
                <label className="space-y-1 text-sm">MRP (Rs)<Input type="number" min="0.01" step="0.01" value={variant.mrp} onChange={(event) => updateVariant(index, { mrp: event.target.value })} required /></label>
                <label className="flex items-center gap-2 self-end pb-2 text-sm">
                  <input type="checkbox" checked={variant.isActive} onChange={(event) => updateVariant(index, { isActive: event.target.checked })} />
                  Active
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm">
                  Weight
                  <Input value={variant.weight} onChange={(event) => updateVariantOption(index, { weight: event.target.value })} placeholder="e.g. 1 kg" />
                </label>
                <label className="space-y-1 text-sm">
                  Color
                  <Input value={variant.color} onChange={(event) => updateVariantOption(index, { color: event.target.value })} placeholder="e.g. Red" />
                </label>
              </div>
            </div>
          ))}
          <Button type="button" variant="outline" onClick={addVariant}>Add variant</Button>
        </fieldset>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={isPending}>{isPending ? "Submitting…" : "Submit for approval"}</Button>
        <Button type="button" variant="outline" onClick={() => router.push("/seller")}>Cancel</Button>
      </div>
      <p className="text-xs text-muted-foreground">Product edits require admin approval. Existing approved details remain live until review.</p>
    </form>
  );
}

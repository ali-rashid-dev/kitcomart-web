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
import { ProductImageField } from "@/components/products/ProductImageField";

export type SellerProductFormValues = {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  categoryId: string;
  brandId: string;
  enabled: boolean;
  purchasePrice: number | null;
  salePrice: number;
  mrp: number;
};

type CatalogOption = { id: string; name: string };

export function SellerProductForm({
  categories,
  brands,
  initial,
  productId,
}: {
  categories: CatalogOption[];
  brands: CatalogOption[];
  initial?: SellerProductFormValues;
  productId?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [values, setValues] = useState<SellerProductFormValues>(initial ?? {
    name: "",
    slug: "",
    description: "",
    imageUrl: "",
    categoryId: "",
    brandId: "",
    enabled: true,
    purchasePrice: null,
    salePrice: 0,
    mrp: 0,
  });

  function update<K extends keyof SellerProductFormValues>(key: K, value: SellerProductFormValues[K]) {
    setSubmissionError(null);
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmissionError(null);
    if (values.purchasePrice === null) {
      setSubmissionError("Purchase price is required.");
      return;
    }
    startTransition(async () => {
      try {
        const payload = {
          ...values,
          slug: values.slug || slugify(values.name),
          purchasePrice: values.purchasePrice,
        };
        const result = productId
          ? await submitSellerProductEditAction(productId, payload)
          : await submitSellerProductAction(payload);
        if (result.success) {
          router.push("/seller");
          router.refresh();
        } else {
          setSubmissionError(result.error.message);
        }
      } catch (error) {
        setSubmissionError(error instanceof Error ? error.message : "Unable to submit the product.");
      }
    });
  }

  return (
    <form onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-5">
      <fieldset disabled={isPending} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span>Name</span>
            <Input value={values.name} onChange={(event) => update("name", event.target.value)} required />
          </label>
          <label className="space-y-1 text-sm">
            <span>URL slug</span>
            <Input value={values.slug} onChange={(event) => update("slug", event.target.value)} />
          </label>
          <label className="space-y-1 text-sm">
            <span>Retail price</span>
            <Input type="number" min="0.01" step="0.01" value={values.mrp} onChange={(event) => update("mrp", Number(event.target.value))} required />
          </label>
          <label className="space-y-1 text-sm">
            <span>Sale price</span>
            <Input type="number" min="0.01" step="0.01" value={values.salePrice} onChange={(event) => update("salePrice", Number(event.target.value))} required />
          </label>
          <label className="space-y-1 text-sm">
            <span>Purchase price</span>
            <Input type="number" min="0" step="0.01" value={values.purchasePrice ?? ""} onChange={(event) => update("purchasePrice", event.target.value === "" ? null : Number(event.target.value))} required />
          </label>
          <label className="space-y-1 text-sm">
            <span>Category</span>
            <select value={values.categoryId} onChange={(event) => update("categoryId", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="">No category</option>
              {categories.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            <span>Brand</span>
            <select value={values.brandId} onChange={(event) => update("brandId", event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">
              <option value="">No brand</option>
              {brands.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
            </select>
          </label>
          <div className="space-y-1 text-sm">
            <span>Product image</span>
            <ProductImageField
              value={values.imageUrl}
              onChange={(value) => update("imageUrl", value)}
              disabled={isPending}
            />
          </div>
          <label className="space-y-1 text-sm sm:col-span-2">
            <span>Description</span>
            <textarea value={values.description} onChange={(event) => update("description", event.target.value)} className="min-h-28 w-full rounded-md border bg-background p-3" />
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={values.enabled} onChange={(event) => update("enabled", event.target.checked)} />
            Active
          </label>
        </div>
        {submissionError && <p role="alert" className="text-sm text-destructive">{submissionError}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={isPending}>{isPending ? "Submitting..." : "Submit for approval"}</Button>
        </div>
      </fieldset>
    </form>
  );
}

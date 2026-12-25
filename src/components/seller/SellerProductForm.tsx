"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  submitSellerProductAction,
  submitSellerProductEditAction,
} from "@/app/(seller)/seller/actions";

export type SellerProductFormValues = {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  categoryId: string;
  brandId: string;
  enabled: boolean;
  variantsEnabled: boolean;
  purchasePrice: number;
  salePrice: number;
  mrp: number;
  variants: Array<Record<string, unknown>>;
};

type CatalogOption = { id: string; name: string };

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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const variantsEnabled = form.get("variantsEnabled") === "on";
    let variants: unknown[] = [];
    if (variantsEnabled) {
      try {
        const parsed = JSON.parse(String(form.get("variants") ?? "[]")) as unknown;
        if (!Array.isArray(parsed)) throw new Error("Variants must be a JSON array.");
        variants = parsed;
      } catch {
        setError("Enter variants as a valid JSON array.");
        return;
      }
    }

    const input = {
      name: form.get("name"),
      slug: form.get("slug"),
      description: form.get("description"),
      imageUrl: form.get("imageUrl"),
      categoryId: form.get("categoryId"),
      brandId: form.get("brandId"),
      enabled: form.get("enabled") === "on",
      variantsEnabled,
      purchasePrice: form.get("purchasePrice"),
      salePrice: form.get("salePrice"),
      mrp: form.get("mrp"),
      variants,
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
          <Input name="name" required maxLength={100} defaultValue={initial?.name} />
        </label>
        <label className="space-y-1 text-sm font-medium">
          URL slug (optional)
          <Input name="slug" defaultValue={initial?.slug} />
        </label>
        <label className="space-y-1 text-sm font-medium sm:col-span-2">
          Description
          <textarea name="description" maxLength={1000} defaultValue={initial?.description} className="min-h-24 w-full rounded-md border bg-background p-3" />
        </label>
        <label className="space-y-1 text-sm font-medium">
          Image URL
          <Input name="imageUrl" type="url" defaultValue={initial?.imageUrl} />
        </label>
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

      <fieldset className="space-y-4 rounded-lg border p-4">
        <legend className="px-1 text-sm font-semibold">Price (Rs)</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="space-y-1 text-sm">Purchase price<Input name="purchasePrice" type="number" min="0" step="0.01" required defaultValue={initial?.purchasePrice} /></label>
          <label className="space-y-1 text-sm">Sale price<Input name="salePrice" type="number" min="0.01" step="0.01" required defaultValue={initial?.salePrice} /></label>
          <label className="space-y-1 text-sm">MRP<Input name="mrp" type="number" min="0.01" step="0.01" required defaultValue={initial?.mrp} /></label>
        </div>
      </fieldset>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" name="variantsEnabled" defaultChecked={initial?.variantsEnabled} />
        This product has variants
      </label>
      <label className="block space-y-1 text-sm font-medium">
        Variant data (JSON array; include SKU, attributes, purchasePrice, salePrice, MRP)
        <textarea
          name="variants"
          defaultValue={JSON.stringify(initial?.variants ?? [], null, 2)}
          className="min-h-40 w-full rounded-md border bg-background p-3 font-mono text-xs"
        />
      </label>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={isPending}>{isPending ? "Submitting…" : "Submit for approval"}</Button>
        <Button type="button" variant="outline" onClick={() => router.push("/seller")}>Cancel</Button>
      </div>
      <p className="text-xs text-muted-foreground">Product edits require admin approval. Existing approved details remain live until review.</p>
    </form>
  );
}

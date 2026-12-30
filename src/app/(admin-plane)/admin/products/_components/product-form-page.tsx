"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowLeft } from "lucide-react";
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
  seoTitle: string;
  metaDescription: string;
  focusKeyword: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  enabled: boolean;
  brandId: string;
  categoryId: string;
};

const DESCRIPTION_MAX = 1000;
const field =
  "h-11 w-full rounded-[10px] border border-border bg-surface px-3 text-text-primary placeholder:text-text-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary aria-[invalid=true]:border-destructive";
const primary = "rounded-[10px] bg-secondary text-secondary-foreground hover:bg-secondary/90";
const secondary = "rounded-[10px] border-border bg-surface text-text-primary hover:bg-background";
const toNumber = (value: unknown) => (value === "" || value === null ? null : Number(value));
const rs = (value: number) => `Rs ${value.toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

export function ProductFormPage({ productId }: { productId?: string }) {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [referenceLoading, setReferenceLoading] = useState(true);
  const [referenceLoadError, setReferenceLoadError] = useState<string | null>(null);
  const [referenceRequestVersion, setReferenceRequestVersion] = useState(0);
  const [productReady, setProductReady] = useState(!productId);
  const [productLoadError, setProductLoadError] = useState<string | null>(null);
  const [productRequestVersion, setProductRequestVersion] = useState(0);
  const [slugEdited, setSlugEdited] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);
  const [useGeneratedSeo, setUseGeneratedSeo] = useState(true);
  const [initialUseGeneratedSeo, setInitialUseGeneratedSeo] = useState(true);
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
    formState: { isSubmitting, isDirty, errors },
  } = useForm<ProductFormValues>({
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      price: 1,
      purchasePrice: null,
      salePrice: null,
      imageUrl: "",
      seoTitle: "",
      metaDescription: "",
      focusKeyword: "",
      canonicalUrl: "",
      ogTitle: "",
      ogDescription: "",
      ogImage: "",
      enabled: true,
      brandId: "",
      categoryId: "",
    },
  });

  const [name, price, salePrice, purchasePrice, description, imageUrl] = watch([
    "name", "price", "salePrice", "purchasePrice", "description", "imageUrl",
  ]);

  useEffect(() => {
    setReferenceLoading(true);
    setReferenceLoadError(null);
    void Promise.all([getBrandsAction(), getCategoriesAction()])
      .then(([brandResult, categoryResult]) => {
        if (!brandResult.success) return setReferenceLoadError(brandResult.error.message);
        if (!categoryResult.success) return setReferenceLoadError(categoryResult.error.message);
        setBrands(brandResult.data.items);
        setCategories(categoryResult.data.items);
      })
      .catch((error: unknown) => {
        setReferenceLoadError(error instanceof Error ? error.message : "Unable to load form options.");
      })
      .finally(() => setReferenceLoading(false));
  }, [referenceRequestVersion]);

  useEffect(() => {
    if (!slugEdited && name) setValue("slug", slugify(name));
  }, [name, setValue, slugEdited]);

  useEffect(() => {
    if (!productId) return;
    const requestedId = productId;
    setProductReady(false);
    setProductLoadError(null);
    const fail = (message: string) => {
      setProductLoadError(message);
      toast.error(message);
    };
    void getAdminProductAction(productId)
      .then((result) => {
        if (latestProductId.current !== requestedId) return;
        if (!result.success) return fail(result.error.message);
        setSlugEdited(true);
        reset(toFormValues(result.data));
        const hasCustomSeo = [
          result.data.seoTitle,
          result.data.metaDescription,
          result.data.focusKeyword,
          result.data.canonicalUrl,
          result.data.ogTitle,
          result.data.ogDescription,
          result.data.ogImage,
        ].some(Boolean);
        setUseGeneratedSeo(!hasCustomSeo);
        setInitialUseGeneratedSeo(!hasCustomSeo);
        setProductReady(true);
      })
      .catch((error: unknown) => {
        if (latestProductId.current !== requestedId) return;
        fail(error instanceof Error ? error.message : "Unable to load the product.");
      });
  }, [productId, productRequestVersion, reset]);

  // Warn before closing or refreshing the tab with unsaved edits.
  const seoIsDirty = useGeneratedSeo !== initialUseGeneratedSeo;

  useEffect(() => {
    if (!isDirty && !seoIsDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, seoIsDirty]);

  async function onSubmit(values: ProductFormValues) {
    clearErrors();
    setSubmissionError(null);
    const input = {
      ...values,
      brandId: values.brandId || null,
      categoryId: values.categoryId || null,
      imageUrl: values.imageUrl || null,
      description: values.description || null,
      seoTitle: useGeneratedSeo ? null : values.seoTitle || null,
      metaDescription: useGeneratedSeo ? null : values.metaDescription || null,
      focusKeyword: useGeneratedSeo ? null : values.focusKeyword || null,
      canonicalUrl: useGeneratedSeo ? null : values.canonicalUrl || null,
      ogTitle: useGeneratedSeo ? null : values.ogTitle || null,
      ogDescription: useGeneratedSeo ? null : values.ogDescription || null,
      ogImage: useGeneratedSeo ? null : values.ogImage || null,
    };
    try {
      const result = productId
        ? await updateProductAction({ id: productId, ...input })
        : await createProductAction(input);
      if (result.success) {
        toast.success(productId ? "Product updated." : "Product created.");
        router.push("/admin/products");
        router.refresh();
        return;
      }
      setSubmissionError(result.error.message);
      Object.entries(result.error.details ?? {}).forEach(([key, message]) => {
        if (key in values) {
          setError(key as keyof ProductFormValues, { type: "server", message: String(message) });
        }
      });
      toast.error(result.error.message);
    } catch {
      setSubmissionError("Couldn't save the product. Check your connection and try again.");
    }
  }

  const leave = () => router.push("/admin/products");
  const loadError = productLoadError ?? referenceLoadError;
  const loading = referenceLoading || !productReady;

  const onSale = salePrice != null && salePrice > 0 && salePrice < price;
  const sellingPrice = onSale ? salePrice : price;
  const hasPrice = Number.isFinite(sellingPrice) && sellingPrice > 0;
  const profit = hasPrice && purchasePrice != null ? sellingPrice - purchasePrice : null;

  return (
    <div className="space-y-6 text-text-primary">
      <PageHeader
        title={productId ? "Edit product" : "Add product"}
        description="Fields marked * are required."
      />

      {loadError ? (
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-destructive">{loadError}</p>
          <div className="flex gap-3">
            <Button
              type="button"
              className={primary}
              onClick={() =>
                productLoadError
                  ? setProductRequestVersion((v) => v + 1)
                  : setReferenceRequestVersion((v) => v + 1)
              }
            >
              Retry
            </Button>
            <Button type="button" variant="outline" className={secondary} onClick={leave}>
              Back to products
            </Button>
          </div>
        </div>
      ) : loading ? (
        <div role="status" className="rounded-xl border border-border bg-surface p-5">
          <span className="sr-only">Loading product form</span>
          <div className="h-96 rounded-xl bg-border motion-safe:animate-pulse" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              <div className="sm:col-span-2 xl:col-span-2">
                <Field id="name" label="Product name *" error={errors.name?.message}>
                  <Input
                    id="name"
                    autoFocus={!productId}
                    maxLength={100}
                    placeholder="e.g. Fresh Red Apples"
                    aria-invalid={Boolean(errors.name)}
                    className={field}
                    {...register("name", {
                      validate: (v) => v.trim() !== "" || "Enter a product name",
                      maxLength: { value: 100, message: "Keep the name under 100 characters" },
                    })}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2 xl:col-span-1">
                <Field
                  id="slug"
                  label="URL slug"
                  hint="Filled in from the name until you edit it."
                  error={errors.slug?.message}
                >
                  <Input
                    id="slug"
                    placeholder="fresh-red-apples"
                    aria-invalid={Boolean(errors.slug)}
                    className={field}
                    {...register("slug", { onChange: () => setSlugEdited(true) })}
                  />
                </Field>
              </div>
              <div>
                <Field id="categoryId" label="Category">
                  <select id="categoryId" className={field} {...register("categoryId")}>
                    <option value="">No category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
              </div>
              <div>
                <Field id="brandId" label="Brand">
                  <select id="brandId" className={field} {...register("brandId")}>
                    <option value="">No brand</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </Field>
              </div>
              <div className="sm:col-span-2 xl:col-span-3">
                <Field
                  id="description"
                  label="Description"
                  hint={`${description?.length ?? 0} / ${DESCRIPTION_MAX}`}
                  error={errors.description?.message}
                >
                  <textarea
                    id="description"
                    maxLength={DESCRIPTION_MAX}
                    placeholder="Size, ingredients, or anything a shopper should know"
                    className={`${field} h-auto min-h-32 py-3`}
                    {...register("description")}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2 xl:col-span-3">
                <h2 className="font-semibold">Search engine optimization</h2>
                <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={useGeneratedSeo}
                    onChange={(event) => setUseGeneratedSeo(event.target.checked)}
                    className="size-4 rounded border-border text-primary focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  Use generated SEO defaults
                </label>
                <p className="mt-1 text-sm text-text-secondary">
                  Hide custom SEO fields and generate title, description, keyword, canonical URL, and social fields automatically.
                </p>
              </div>
              {!useGeneratedSeo && (
                <>
                  <div className="sm:col-span-2 xl:col-span-3">
                    <Field id="seoTitle" label="SEO title" hint="Recommended: 50–60 characters." error={errors.seoTitle?.message}>
                      <Input id="seoTitle" maxLength={70} className={field} {...register("seoTitle")} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2 xl:col-span-3">
                    <Field id="metaDescription" label="Meta description" hint="Recommended: 150–160 characters." error={errors.metaDescription?.message}>
                      <textarea id="metaDescription" maxLength={160} className={`${field} h-auto min-h-24 py-3`} {...register("metaDescription")} />
                    </Field>
                  </div>
                  <div>
                    <Field id="focusKeyword" label="Focus keyword" error={errors.focusKeyword?.message}>
                      <Input id="focusKeyword" maxLength={100} className={field} {...register("focusKeyword")} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2 xl:col-span-2">
                    <Field id="canonicalUrl" label="Canonical URL" error={errors.canonicalUrl?.message}>
                      <Input id="canonicalUrl" maxLength={2048} placeholder="https://kitcomart.com/products/product-slug" className={field} {...register("canonicalUrl")} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2 xl:col-span-3">
                    <Field id="ogTitle" label="Social title" error={errors.ogTitle?.message}>
                      <Input id="ogTitle" maxLength={70} className={field} {...register("ogTitle")} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2 xl:col-span-3">
                    <Field id="ogDescription" label="Social description" error={errors.ogDescription?.message}>
                      <textarea id="ogDescription" maxLength={160} className={`${field} h-auto min-h-24 py-3`} {...register("ogDescription")} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2 xl:col-span-3">
                    <Field id="ogImage" label="Social image URL" hint="Defaults to the primary product image." error={errors.ogImage?.message}>
                      <Input id="ogImage" maxLength={2048} className={field} {...register("ogImage")} />
                    </Field>
                  </div>
                </>
              )}
              <div>
                <Field id="price" label="Retail price (Rs) *" error={errors.price?.message}>
                    <Input
                      id="price"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      aria-invalid={Boolean(errors.price)}
                      className={field}
                      {...register("price", {
                        valueAsNumber: true,
                        validate: (v) => v >= 1 || "Enter at least Rs 1",
                        deps: ["salePrice"],
                      })}
                    />
                </Field>
              </div>
              <div>
                <Field id="salePrice" label="Sale price (Rs)" error={errors.salePrice?.message}>
                    <Input
                      id="salePrice"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="Optional"
                      aria-invalid={Boolean(errors.salePrice)}
                      className={field}
                      {...register("salePrice", {
                        setValueAs: toNumber,
                        validate: (v, all) =>
                          v == null || (v >= 0 && v < all.price) || "Must be below the retail price",
                      })}
                    />
                </Field>
              </div>
              <div className="sm:col-span-2 xl:col-span-1">
                <Field id="purchasePrice" label="Purchase price (Rs)" error={errors.purchasePrice?.message}>
                    <Input
                      id="purchasePrice"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      placeholder="Optional"
                      aria-invalid={Boolean(errors.purchasePrice)}
                      className={field}
                      {...register("purchasePrice", {
                        setValueAs: toNumber,
                        validate: (v) => v == null || v >= 0 || "Can't be negative",
                      })}
                    />
                </Field>
              </div>
              {hasPrice && (
                <div className="sm:col-span-2 xl:col-span-3">
                  <div aria-live="polite" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                    <span className="rounded-r-[10px] rounded-l-full border border-border bg-background py-2 pr-4 pl-5 font-serif text-lg">
                      {rs(sellingPrice)}
                      {onSale && <s className="ml-2 text-sm text-text-secondary">{rs(price)}</s>}
                    </span>
                    {onSale && (
                      <span className="text-destructive">{Math.round((1 - sellingPrice / price) * 100)}% off</span>
                    )}
                    {profit != null && (
                      <span className={profit < 0 ? "text-destructive" : "text-secondary"}>
                        {profit < 0 ? `Loss of ${rs(-profit)}` : `Profit ${rs(profit)}`} per unit (
                        {Math.round((profit / sellingPrice) * 100)}% margin)
                      </span>
                    )}
                  </div>
                </div>
              )}
              <div className="sm:col-span-2 xl:col-span-3">
                <Field id="imageUrl" label="Product image">
                  <ProductImageField
                    value={imageUrl}
                    onChange={(value) => setValue("imageUrl", value, { shouldDirty: true })}
                    disabled={isSubmitting}
                    variant="dashed"
                    onUploadingChange={setImageUploading}
                  />
                </Field>
              </div>
              <div className="sm:col-span-2 xl:col-span-3">
                <label className="flex cursor-pointer items-center justify-between gap-4 rounded-[10px] border border-border bg-background px-4 py-3">
                  <span>
                    <span className="block font-medium">Active product</span>
                    <span className="text-sm text-text-secondary">Turn off to disable it.</span>
                  </span>
                  <input type="checkbox" role="switch" {...register("enabled")} className="peer sr-only" />
                  <span className="relative h-6 w-11 shrink-0 rounded-full bg-text-secondary/40 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-on-brand after:transition-transform peer-checked:bg-secondary peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2" />
                </label>
              </div>
            </div>
          </section>

          {submissionError && (
            <div role="alert" className="rounded-[10px] border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
              {submissionError}
            </div>
          )}

          <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border border-border bg-surface/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {confirmDiscard ? (
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <span className="text-sm">Discard unsaved changes?</span>
                <Button type="button" variant="outline" className={secondary} onClick={leave}>Discard</Button>
                <Button type="button" variant="outline" className={secondary} onClick={() => setConfirmDiscard(false)}>
                  Keep editing
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className={`${secondary} w-full sm:w-auto`}
                onClick={() => (isDirty || seoIsDirty ? setConfirmDiscard(true) : leave())}
              >
                <ArrowLeft className="mr-2 size-4" /> Cancel
              </Button>
            )}
            <div className="flex w-full flex-col gap-3 sm:ml-auto sm:w-auto sm:flex-row sm:items-center">
              {(isDirty || seoIsDirty) && <span className="text-sm text-text-secondary">Unsaved changes</span>}
              <Button type="submit" className={`${primary} w-full sm:w-auto`} disabled={isSubmitting || imageUploading || Boolean(productId && !isDirty && !seoIsDirty)}>
                {isSubmitting ? "Saving..." : productId ? "Save changes" : "Create product"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

function Field({ id, label, hint, error, children }: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p role="alert" className="text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-text-secondary">{hint}</p>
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
    seoTitle: product.seoTitle ?? "",
    metaDescription: product.metaDescription ?? "",
    focusKeyword: product.focusKeyword ?? "",
    canonicalUrl: product.canonicalUrl ?? "",
    ogTitle: product.ogTitle ?? "",
    ogDescription: product.ogDescription ?? "",
    ogImage: product.ogImage ?? "",
    enabled: product.enabled,
    brandId: product.brandId ?? "",
    categoryId: product.categoryId ?? "",
  };
}
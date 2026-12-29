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
  enabled: boolean;
  brandId: string;
  categoryId: string;
};

const DESCRIPTION_MAX = 1000;
const field =
  "h-11 w-full rounded-[10px] border border-[#F0E9DE] bg-white px-3 text-[#2B2420] placeholder:text-[#7A6F63]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D96C3F] aria-[invalid=true]:border-[#C9483A]";
const primary = "rounded-[10px] bg-[#D96C3F] text-white hover:bg-[#c25c31]";
const secondary = "rounded-[10px] border-[#F0E9DE] bg-white text-[#2B2420] hover:bg-[#FAF6F0]";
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
        setProductReady(true);
      })
      .catch((error: unknown) => {
        if (latestProductId.current !== requestedId) return;
        fail(error instanceof Error ? error.message : "Unable to load the product.");
      });
  }, [productId, productRequestVersion, reset]);

  // Warn before closing or refreshing the tab with unsaved edits.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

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
    <div className="space-y-6 text-[#2B2420]">
      <PageHeader
        title={productId ? "Edit product" : "Add product"}
        description="Fields marked * are required."
      />

      {loadError ? (
        <div role="alert" className="space-y-3 rounded-xl border border-[#F0E9DE] bg-white p-5">
          <p className="text-sm text-[#C9483A]">{loadError}</p>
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
        <div role="status" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <span className="sr-only">Loading product form</span>
          <div className="h-96 rounded-xl bg-[#F0E9DE] motion-safe:animate-pulse" />
          <div className="h-64 rounded-xl bg-[#F0E9DE] motion-safe:animate-pulse" />
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-5">
              <Section title="Details">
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
              </Section>

              <Section title="Pricing">
                <div className="grid gap-4 sm:grid-cols-3">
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
                  <div aria-live="polite" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                    <span className="rounded-r-[10px] rounded-l-full border border-[#F0E9DE] bg-[#FAF6F0] py-2 pr-4 pl-5 font-serif text-lg">
                      {rs(sellingPrice)}
                      {onSale && <s className="ml-2 text-sm text-[#7A6F63]">{rs(price)}</s>}
                    </span>
                    {onSale && (
                      <span className="text-[#C9483A]">{Math.round((1 - sellingPrice / price) * 100)}% off</span>
                    )}
                    {profit != null && (
                      <span className={profit < 0 ? "text-[#C9483A]" : "text-[#2D4A3E]"}>
                        {profit < 0 ? `Loss of ${rs(-profit)}` : `Profit ${rs(profit)}`} per unit (
                        {Math.round((profit / sellingPrice) * 100)}% margin)
                      </span>
                    )}
                  </div>
                )}
              </Section>
            </div>

            <div className="space-y-5">
              <Section title="Visibility">
                <label className="flex cursor-pointer items-center justify-between gap-4">
                  <span>
                    <span className="block font-medium">Active product</span>
                    <span className="text-sm text-[#7A6F63]">Turn off to disable it.</span>
                  </span>
                  <input type="checkbox" role="switch" {...register("enabled")} className="peer sr-only" />
                  <span className="relative h-6 w-11 shrink-0 rounded-full bg-[#7A6F63]/40 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-[#2D4A3E] peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#D96C3F] peer-focus-visible:ring-offset-2" />
                </label>
              </Section>

              <Section title="Product image">
                <ProductImageField
                  value={imageUrl}
                  onChange={(value) => setValue("imageUrl", value, { shouldDirty: true })}
                  disabled={isSubmitting}
                />
              </Section>

              <Section title="Organisation">
                <Field id="categoryId" label="Category">
                  <select id="categoryId" className={field} {...register("categoryId")}>
                    <option value="">No category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
                <Field id="brandId" label="Brand">
                  <select id="brandId" className={field} {...register("brandId")}>
                    <option value="">No brand</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </Field>
              </Section>
            </div>
          </div>

          {submissionError && (
            <div role="alert" className="rounded-[10px] border border-[#C9483A]/30 bg-[#C9483A]/10 p-4 text-sm text-[#C9483A]">
              {submissionError}
            </div>
          )}

          <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F0E9DE] bg-white/95 p-3 shadow-[0_8px_24px_rgba(43,36,32,0.10)] backdrop-blur">
            {confirmDiscard ? (
              <div className="flex flex-wrap items-center gap-2">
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
                className={secondary}
                onClick={() => (isDirty ? setConfirmDiscard(true) : leave())}
              >
                <ArrowLeft className="mr-2 size-4" /> Cancel
              </Button>
            )}
            <div className="ml-auto flex items-center gap-3">
              {isDirty && <span className="text-sm text-[#7A6F63]">Unsaved changes</span>}
              <Button type="submit" className={primary} disabled={isSubmitting || Boolean(productId && !isDirty)}>
                {isSubmitting ? "Saving..." : productId ? "Save changes" : "Create product"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-[#F0E9DE] bg-white p-5">
      <h2 className="font-serif text-lg font-semibold">{title}</h2>
      {children}
    </section>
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
        <p role="alert" className="text-sm text-[#C9483A]">{error}</p>
      ) : (
        hint && <p className="text-xs text-[#7A6F63]">{hint}</p>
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
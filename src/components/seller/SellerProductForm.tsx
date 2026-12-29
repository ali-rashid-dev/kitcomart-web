"use client";

import { useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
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
type ErrorKey = "name" | "mrp" | "salePrice" | "purchasePrice";

const field =
  "h-11 w-full rounded-[10px] border border-[#F0E9DE] bg-white px-3 text-base text-[#2B2420] placeholder:text-[#7A6F63]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D96C3F] aria-[invalid=true]:border-[#C9483A] sm:text-sm";
const primary = "rounded-[10px] bg-[#D96C3F] text-white hover:bg-[#c25c31]";
const secondary = "rounded-[10px] border-[#F0E9DE] bg-white text-[#2B2420] hover:bg-[#FAF6F0]";
const rs = (value: number) => `Rs ${value.toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;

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
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({});
  const [slugEdited, setSlugEdited] = useState(Boolean(initial?.slug));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Prices stay as text while typing, so decimals and empty fields behave.
  const [start] = useState(() => ({
    name: initial?.name ?? "",
    slug: initial?.slug ?? "",
    description: initial?.description ?? "",
    imageUrl: initial?.imageUrl ?? "",
    categoryId: initial?.categoryId ?? "",
    brandId: initial?.brandId ?? "",
    enabled: initial?.enabled ?? true,
    mrp: initial?.mrp ? String(initial.mrp) : "",
    salePrice: initial?.salePrice ? String(initial.salePrice) : "",
    purchasePrice: initial?.purchasePrice != null ? String(initial.purchasePrice) : "",
  }));
  const [values, setValues] = useState(start);
  const isDirty = JSON.stringify(values) !== JSON.stringify(start);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function update<K extends keyof typeof values>(key: K, value: (typeof values)[K]) {
    setSubmissionError(null);
    setErrors((current) => ({ ...current, [key]: undefined }));
    setValues((current) => ({
      ...current,
      [key]: value,
      ...(key === "name" && !slugEdited ? { slug: slugify(String(value)) } : {}),
    }));
  }

  const mrp = Number(values.mrp);
  const salePrice = Number(values.salePrice);
  const purchasePrice = values.purchasePrice === "" ? null : Number(values.purchasePrice);
  const hasPrice = salePrice > 0 && mrp >= salePrice;
  const profit = hasPrice && purchasePrice !== null ? salePrice - purchasePrice : null;

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmissionError(null);
    const next: Partial<Record<ErrorKey, string>> = {};
    if (!values.name.trim()) next.name = "Enter a product name";
    if (!(mrp > 0)) next.mrp = "Enter a price above 0";
    if (!(salePrice > 0)) next.salePrice = "Enter a price above 0";
    else if (mrp > 0 && salePrice > mrp) next.salePrice = "Can't be above the retail price";
    if (purchasePrice === null || purchasePrice < 0) next.purchasePrice = "Enter what you paid (0 or more)";
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first || purchasePrice === null) {
      document.getElementById(first ?? "purchasePrice")?.focus();
      return;
    }

    startTransition(async () => {
      try {
        const payload = {
          ...values,
          slug: values.slug || slugify(values.name),
          mrp,
          salePrice,
          purchasePrice,
        };
        const result = productId
          ? await submitSellerProductEditAction(productId, payload)
          : await submitSellerProductAction(payload);
        if (result.success) {
          toast.success("Sent for approval.");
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

  const priceInput = (key: "mrp" | "salePrice" | "purchasePrice", label: string, hint: string) => (
    <Field id={key} label={label} hint={hint} error={errors[key]}>
      <Input
        id={key}
        type="number"
        inputMode="decimal"
        min="0"
        step="0.01"
        placeholder="0"
        value={values[key]}
        onChange={(event) => update(key, event.target.value)}
        aria-invalid={Boolean(errors[key])}
        className={field}
      />
    </Field>
  );

  const leave = () => router.push("/seller");

  return (
    <form onSubmit={submit} noValidate className="text-[#2B2420]">
      <fieldset disabled={isPending} className="space-y-5">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-5">
            <Section title="Details">
              <Field id="name" label="Product name *" error={errors.name}>
                <Input
                  id="name"
                  autoFocus={!productId}
                  maxLength={100}
                  placeholder="e.g. Fresh Red Apples"
                  value={values.name}
                  onChange={(event) => update("name", event.target.value)}
                  aria-invalid={Boolean(errors.name)}
                  className={field}
                />
              </Field>
              <Field id="slug" label="URL slug" hint="Filled in from the name until you edit it.">
                <Input
                  id="slug"
                  value={values.slug}
                  onChange={(event) => {
                    setSlugEdited(true);
                    update("slug", event.target.value);
                  }}
                  className={field}
                />
              </Field>
              <Field id="description" label="Description" hint={`${values.description.length} characters`}>
                <textarea
                  id="description"
                  placeholder="Size, ingredients, or anything a shopper should know"
                  value={values.description}
                  onChange={(event) => update("description", event.target.value)}
                  className={`${field} h-auto min-h-32 py-3`}
                />
              </Field>
            </Section>

            <Section title="Pricing">
              <div className="grid gap-4 sm:grid-cols-3">
                {priceInput("mrp", "Retail price (Rs) *", "Price before discount")}
                {priceInput("salePrice", "Sale price (Rs) *", "What the shopper pays")}
                {priceInput("purchasePrice", "Purchase price (Rs) *", "What you paid")}
              </div>
              {hasPrice && (
                <div aria-live="polite" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                  <span className="rounded-l-full rounded-r-[10px] border border-[#F0E9DE] bg-[#FAF6F0] py-2 pl-5 pr-4 font-serif text-lg">
                    {rs(salePrice)}
                    {mrp > salePrice && <s className="ml-2 text-sm text-[#7A6F63]">{rs(mrp)}</s>}
                  </span>
                  {mrp > salePrice && (
                    <span className="text-[#C9483A]">{Math.round((1 - salePrice / mrp) * 100)}% off</span>
                  )}
                  {profit !== null && (
                    <span className={profit < 0 ? "text-[#C9483A]" : "text-[#2D4A3E]"}>
                      {profit < 0 ? `Loss of ${rs(-profit)}` : `Profit ${rs(profit)}`} per unit (
                      {Math.round((profit / salePrice) * 100)}% margin)
                    </span>
                  )}
                </div>
              )}
            </Section>
          </div>

          <div className="space-y-5">
            <Section title="Product image">
              <ProductImageField
                value={values.imageUrl}
                onChange={(value) => update("imageUrl", value)}
                disabled={isPending}
              />
            </Section>
            <Section title="Organisation">
              {(
                [
                  ["categoryId", "Category", "No category", categories],
                  ["brandId", "Brand", "No brand", brands],
                ] as const
              ).map(([key, label, empty, options]) => (
                <Field key={key} id={key} label={label}>
                  <select id={key} value={values[key]} onChange={(event) => update(key, event.target.value)} className={field}>
                    <option value="">{empty}</option>
                    {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
                  </select>
                </Field>
              ))}
              <label className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={values.enabled}
                  onChange={(event) => update("enabled", event.target.checked)}
                  className="size-4 accent-[#2D4A3E]"
                />
                Active product
              </label>
            </Section>
          </div>
        </div>

        {submissionError && (
          <p role="alert" className="rounded-[10px] border border-[#C9483A]/30 bg-[#C9483A]/10 p-4 text-sm text-[#C9483A]">
            {submissionError}
          </p>
        )}

        <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F0E9DE] bg-white/95 p-3 shadow-[0_8px_24px_rgba(43,36,32,0.10)] backdrop-blur">
          {confirmDiscard ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Discard unsaved changes?</span>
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
              Cancel
            </Button>
          )}
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-sm text-[#7A6F63] sm:inline">An admin reviews it before approval.</span>
            <Button type="submit" className={primary} disabled={isPending || Boolean(productId && !isDirty)}>
              {isPending ? "Submitting..." : "Submit for approval"}
            </Button>
          </div>
        </div>
      </fieldset>
    </form>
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
    <div className="space-y-1.5 text-sm">
      <label htmlFor={id} className="font-medium">{label}</label>
      {children}
      {error ? (
        <p role="alert" className="text-[#C9483A]">{error}</p>
      ) : (
        hint && <p className="text-xs text-[#7A6F63]">{hint}</p>
      )}
    </div>
  );
}
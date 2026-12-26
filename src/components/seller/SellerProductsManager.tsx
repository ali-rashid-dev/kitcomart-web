"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PackageSearch, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SellerProductControls } from "@/components/seller/SellerProductControls";
import { getSupportedImageSrc } from "@/lib/image";
import { formatCurrency } from "@/lib/currency";

const PAGE_SIZE = 12;

type ManagerProduct = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  price: number;
  salePrice: number | null;
  enabled: boolean;
  isPublished: boolean;
  variantsEnabled: boolean;
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
  variants: Array<{
    id: string;
    sku: string;
    isActive: boolean;
  }>;
  submissions: Array<{ id: string }>;
};

export function SellerProductsManager({ products }: { products: ManagerProduct[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);

  const categories = useMemo(
    () => [...new Map(products.flatMap((product) => product.category ? [[product.category.id, product.category.name]] : []).map(([id, name]) => [id, name])).entries()],
    [products],
  );

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesQuery = !normalized ||
        product.name.toLowerCase().includes(normalized) ||
        product.slug.toLowerCase().includes(normalized) ||
        product.brand?.name.toLowerCase().includes(normalized);
      const matchesCategory = category === "all" || product.category?.id === category;
      const matchesStatus =
        status === "all" ||
        (status === "published" && product.isPublished) ||
        (status === "draft" && !product.isPublished) ||
        (status === "stock" && product.enabled) ||
        (status === "out" && !product.enabled) ||
        (status === "pending" && product.submissions.length > 0);
      return matchesQuery && matchesCategory && matchesStatus;
    });
  }, [category, products, query, status]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function resetPage() {
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-[minmax(0,1fr)_180px_180px]">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              resetPage();
            }}
            placeholder="Search name, slug, or brand"
            className="pl-9"
          />
        </label>
        <label>
          <span className="sr-only">Category</span>
          <select aria-label="Category" value={category} onChange={(event) => { setCategory(event.target.value); resetPage(); }} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="all">All categories</option>
            {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select aria-label="Status" value={status} onChange={(event) => { setStatus(event.target.value); resetPage(); }} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="all">All status</option>
            <option value="published">Published</option>
            <option value="draft">Not published</option>
            <option value="stock">In stock</option>
            <option value="out">Out of stock</option>
            <option value="pending">Pending review</option>
          </select>
        </label>
      </div>

      <p className="text-sm text-muted-foreground">{filtered.length} of {products.length} products</p>

      {filtered.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center">
          <PackageSearch className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-medium">No products match your filters.</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => { setQuery(""); setCategory("all"); setStatus("all"); }}>Clear filters</Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {paginated.map((product) => {
            const image = getSupportedImageSrc(product.imageUrl);
            const price = product.salePrice ?? product.price;
            return (
              <article key={product.id} className="overflow-hidden rounded-xl border bg-card">
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  {image ? (
                    <Image src={image} alt={product.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="object-cover" />
                  ) : (
                    <div className="grid size-full place-items-center text-muted-foreground"><PackageSearch className="size-10" /></div>
                  )}
                  <div className="absolute left-3 top-3 flex gap-2">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${product.isPublished ? "bg-green-100 text-green-800" : "bg-muted text-muted-foreground"}`}>
                      {product.isPublished ? "Published" : "Not published"}
                    </span>
                  </div>
                </div>
                <div className="space-y-3 p-4">
                  <div>
                    <h2 className="line-clamp-2 font-semibold">{product.name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">{product.category?.name ?? "No category"}{product.brand ? ` · ${product.brand.name}` : ""}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{formatCurrency(price)}</p>
                    <span className={`text-xs font-medium ${product.enabled ? "text-green-700" : "text-destructive"}`}>{product.enabled ? "In stock" : "Out of stock"}</span>
                  </div>
                  {product.submissions.length > 0 && <p className="text-xs text-amber-700">Change pending verification</p>}
                  {product.variantsEnabled && (
                    <div className="space-y-2 border-t pt-3">
                      {product.variants.map((variant) => (
                        <SellerProductControls key={variant.id} productId={product.id} variantId={variant.id} variantLabel={variant.sku} enabled={variant.isActive} />
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 border-t pt-3">
                    <Link href={`/seller/products/${product.id}/edit`} className="inline-flex h-8 items-center rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted">Edit</Link>
                    <SellerProductControls productId={product.id} enabled={product.enabled} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {filtered.length > PAGE_SIZE && (
        <nav aria-label="Seller products pagination" className="flex items-center justify-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={safePage === 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>
            Previous
          </Button>
          <span className="px-2 text-sm text-muted-foreground">Page {safePage} of {pageCount}</span>
          <Button type="button" variant="outline" size="sm" disabled={safePage === pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}

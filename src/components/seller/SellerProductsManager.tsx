"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MoreHorizontal, PackageSearch, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SellerProductControls } from "@/components/seller/SellerProductControls";
import { getSupportedImageSrc } from "@/lib/image";
import { formatCurrency } from "@/lib/currency";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteSellerProductAction, toggleSellerProductStockAction } from "@/app/(seller)/seller/actions";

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
  const router = useRouter();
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
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[850px] text-sm">
            <thead className="border-b bg-muted/40 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Category / Brand</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Variants</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {paginated.map((product) => {
                const image = getSupportedImageSrc(product.imageUrl);
                const price = product.salePrice ?? product.price;
                return (
                  <tr key={product.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border bg-muted">
                          {image ? <Image src={image} alt={product.name} fill sizes="56px" className="object-cover" /> : <div className="grid size-full place-items-center"><PackageSearch className="size-5 text-muted-foreground" /></div>}
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-52 truncate font-medium">{product.name}</p>
                          <p className="mt-1 max-w-52 truncate text-xs text-muted-foreground">{product.slug}</p>
                          {product.submissions.length > 0 && <p className="mt-1 text-xs text-amber-700">Pending verification</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p>{product.category?.name ?? "No category"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{product.brand?.name ?? "No brand"}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">{formatCurrency(price)}</td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <p className={product.isPublished ? "text-green-700" : "text-muted-foreground"}>{product.isPublished ? "Published" : "Not published"}</p>
                        <p className={product.enabled ? "text-green-700" : "text-destructive"}>{product.enabled ? "In stock" : "Out of stock"}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {product.variantsEnabled ? (
                        <div className="max-w-56 space-y-1">
                          {product.variants.length === 0 ? <span className="text-muted-foreground">None</span> : product.variants.map((variant) => (
                            <SellerProductControls key={variant.id} productId={product.id} variantId={variant.id} variantLabel={variant.sku} enabled={variant.isActive} />
                          ))}
                        </div>
                      ) : <span className="text-muted-foreground">Simple</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          className="inline-flex size-8 items-center justify-center rounded-md text-sm hover:bg-muted"
                          aria-label={`Actions for ${product.name}`}
                        >
                          <MoreHorizontal className="size-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => router.push(`/seller/products/${product.id}/edit`)}>Edit</DropdownMenuItem>
                          <DropdownMenuItem onSelect={async () => {
                            const result = await toggleSellerProductStockAction(product.id, !product.enabled);
                            if (result.success) window.location.reload();
                          }}>{product.enabled ? "Mark out of stock" : "Mark in stock"}</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive" onSelect={async () => {
                            if (!window.confirm("Delete this product from the catalog?")) return;
                            const result = await deleteSellerProductAction(product.id);
                            if (result.success) window.location.reload();
                          }}>Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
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

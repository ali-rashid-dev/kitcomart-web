"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock3 } from "lucide-react";
import { ProductGallery } from "@/components/products/ProductGallery";
import { AddToCartButton } from "@/components/products/AddToCartButton";
import { QuantitySelector } from "@/components/products/QuantitySelector";
import { cartStore, useCartState } from "@/lib/cart/store";
import { formatCurrency } from "@/lib/currency";
import type { CustomerProduct } from "@/components/products/data";

export function ProductPurchaseExperience({ product }: { product: CustomerProduct }) {
  const { lines } = useCartState();
  const cartLine = lines.find((line) => line.productId === product.id);
  const inCart = cartLine?.quantity ?? 0;
  const [quantity, setQuantity] = useState(1);
  const price = product.price;
  const effectivePrice = product.effectivePrice;
  const soldOut = !product.enabled;
  const purchaseQuantity = Math.min(quantity, 99);

  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
      <ProductGallery
        product={{
          ...product,
          imageUrl: product.imageUrl,
          enabled: !soldOut,
        }}
      />
      <div className="animate-rise min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {product.brandName || "kitcomart"} · {product.categoryName || "Groceries"}
        </p>
        <h1 className="mt-2 font-display text-3xl leading-tight text-foreground sm:text-4xl">{product.name}</h1>

        <div aria-live="polite" aria-atomic="true" className="mt-5 flex flex-wrap items-end gap-3">
          <span className="font-display text-4xl text-foreground">{formatCurrency(effectivePrice)}</span>
          {effectivePrice < price && <span className="pb-1 text-lg text-muted-foreground line-through">{formatCurrency(price)}</span>}
          {price > effectivePrice && <span className="mb-1 rounded-lg bg-destructive/10 px-2 py-1 text-xs font-bold text-destructive">SALE</span>}
        </div>
        <p aria-live="polite" className={`mt-3 text-sm font-semibold ${soldOut ? "text-destructive" : "text-success-text"}`}>
          <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full bg-current" />
          {soldOut ? "Unavailable" : "In stock"}
        </p>
        <p className="mt-4 max-w-prose text-sm leading-relaxed text-muted-foreground">
          {product.description || "High quality grocery product."}
        </p>

        <div className="mt-6 rounded-3xl border border-border bg-card p-4">
          {inCart > 0 && !soldOut ? (
            <div className="flex flex-wrap items-center gap-3">
              <QuantitySelector
                value={inCart}
                onChange={(next) => void cartStore.updateQuantity(product.id, next)}
                max={99}
                label={product.name}
              />
              <p className="text-sm font-semibold text-success-text">In your basket</p>
              <Link href="/cart" className="ml-auto text-sm font-semibold text-primary underline-offset-4 hover:underline">View cart</Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <QuantitySelector value={purchaseQuantity} onChange={setQuantity} disabled={soldOut} max={99} label={product.name} />
              <div className="flex min-w-[12rem] flex-1">
                <AddToCartButton
                  label={product.name}
                  disabled={soldOut}
                  size="lg"
                  productId={product.id}
                  quantity={purchaseQuantity}
                />
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-card/70 p-3">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-secondary" />
          <p className="text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">New orders are delivered within 20 minutes</span> of placement.
          </p>
        </div>
      </div>
    </div>
  );
}

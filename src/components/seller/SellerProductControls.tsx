"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteSellerProductAction, toggleSellerProductStockAction } from "@/app/(seller)/seller/actions";

export function SellerProductControls({
  productId,
  enabled,
  variantId,
  variantLabel,
}: {
  productId: string;
  enabled: boolean;
  variantId?: string;
  variantLabel?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<{ success: boolean; error?: { message: string } }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.success) {
        setError(result.error?.message ?? "The request could not be completed.");
        return;
      }
      window.location.reload();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {variantLabel && <span className="text-xs text-muted-foreground">{variantLabel}</span>}
      <Button size="sm" variant="outline" disabled={isPending} onClick={() => run(() => toggleSellerProductStockAction(productId, !enabled, variantId))}>
        {enabled ? "Mark out of stock" : "Mark in stock"}
      </Button>
      <Button size="sm" variant="destructive" disabled={isPending} onClick={() => {
        if (window.confirm("Delete this product from the catalog?")) {
          run(() => deleteSellerProductAction(productId));
        }
      }}>
        Delete
      </Button>
      {error && <span role="alert" className="text-xs text-destructive">{error}</span>}
    </div>
  );
}

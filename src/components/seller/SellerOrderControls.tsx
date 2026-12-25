"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { advanceSellerOrderPackingAction } from "@/app/(seller)/seller/actions";

export function SellerOrderControls({ orderId, status }: { orderId: string; status: "PLACED" | "PACKING" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div>
      <Button
        size="sm"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await advanceSellerOrderPackingAction(orderId, status);
            if (!result.success) {
              setError(result.error.message);
              return;
            }
            router.refresh();
          });
        }}
      >
        {status === "PLACED" ? "Start packing" : "Mark packed"}
      </Button>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

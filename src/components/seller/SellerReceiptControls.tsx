"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  confirmSellerReturnedOrderAction,
  confirmSellerSettlementAction,
} from "@/app/(seller)/seller/actions";

export function SellerReceiptControls({
  orderId,
  kind,
}: {
  orderId: string;
  kind: "return" | "settlement";
}) {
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
            const result = kind === "return"
              ? await confirmSellerReturnedOrderAction(orderId)
              : await confirmSellerSettlementAction(orderId);
            if (!result.success) {
              setError(result.error.message);
              return;
            }
            router.refresh();
          });
        }}
      >
        {kind === "return" ? "Confirm returned items received" : "Confirm cash received"}
      </Button>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

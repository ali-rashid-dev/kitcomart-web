"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSellerSubmissionAction } from "@/app/(seller)/seller/actions";

export function SellerSubmissionControls({ submissionId }: { submissionId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div>
      <button
        type="button"
        className="text-sm text-destructive disabled:opacity-50"
        disabled={isPending}
        onClick={() => {
          if (!window.confirm("Remove this pending submission?")) return;
          setError(null);
          startTransition(async () => {
            const result = await deleteSellerSubmissionAction(submissionId);
            if (!result.success) {
              setError(result.error.message);
              return;
            }
            router.refresh();
          });
        }}
      >
        Remove pending submission
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

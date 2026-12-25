"use client";

import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPendingProductSubmissionsAction, reviewProductSubmissionAction } from "@/app/(admin-plane)/admin/products/submissions/actions";

type Submission = {
  id: string;
  slug: string;
  submittedAt: string;
  seller: { id: string; name: string; email: string };
  productName: string | null;
  payload: {
    name: string;
    description: string | null;
    purchasePrice: number;
    salePrice: number;
    mrp: number;
    variantsEnabled: boolean;
    variants: Array<{ sku: string; attributes: Record<string, string>; purchasePrice: number; salePrice: number; mrp: number; imageUrl: string | null }>;
  } | null;
};

export function ProductSubmissionQueue() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  async function reload() {
    const result = await getPendingProductSubmissionsAction();
    if (!result.success) {
      setError(result.error.message);
      return;
    }
    setSubmissions(result.data);
  }

  useEffect(() => {
    let cancelled = false;
    getPendingProductSubmissionsAction().then((result) => {
      if (cancelled) return;
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      setSubmissions(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function review(id: string, decision: "approve" | "reject") {
    setError(null);
    startTransition(async () => {
      const result = await reviewProductSubmissionAction(id, decision, reasons[id]);
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      await reload();
    });
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {submissions.length === 0 ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">No product submissions are awaiting review.</div>
      ) : submissions.map((submission) => (
        <article key={submission.id} className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex flex-wrap justify-between gap-3">
            <div><h2 className="font-semibold">{submission.payload?.name ?? "Invalid product submission"}</h2><p className="text-sm text-muted-foreground">{submission.productName ? `Edit: ${submission.productName}` : "New product"} · {submission.seller.name} ({submission.seller.email})</p></div>
            <p className="text-xs text-muted-foreground">{new Date(submission.submittedAt).toLocaleString()}</p>
          </div>
          {submission.payload ? (
            <div className="space-y-1 text-sm">
              <p>{submission.payload.description || "No description"}</p>
              <p>Purchase {submission.payload.purchasePrice.toFixed(2)} · Sale {submission.payload.salePrice.toFixed(2)} · MRP {submission.payload.mrp.toFixed(2)} Rs</p>
              {submission.payload.variantsEnabled && submission.payload.variants.length > 0 && (
                <div className="mt-2 space-y-2">
                  {submission.payload.variants.map((variant) => (
                    <div key={variant.sku} className="rounded-md border p-2">
                      <p className="font-medium">{variant.sku}</p>
                      <p>{Object.entries(variant.attributes).map(([key, value]) => `${key}: ${value}`).join(" · ")}</p>
                      <p>Purchase {variant.purchasePrice.toFixed(2)} · Sale {variant.salePrice.toFixed(2)} · MRP {variant.mrp.toFixed(2)} Rs</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : <p className="text-sm text-destructive">This saved submission does not match the current product format and cannot be approved.</p>}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Rejection reason"
              placeholder="Reason required to reject"
              value={reasons[submission.id] ?? ""}
              onChange={(event) => setReasons((current) => ({ ...current, [submission.id]: event.target.value }))}
            />
            <Button variant="outline" disabled={isPending || !reasons[submission.id]?.trim()} onClick={() => review(submission.id, "reject")}>Reject</Button>
            <Button disabled={isPending || !submission.payload} onClick={() => review(submission.id, "approve")}>Approve and publish</Button>
          </div>
        </article>
      ))}
    </div>
  );
}

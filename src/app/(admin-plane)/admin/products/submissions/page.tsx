import { ProductSubmissionQueue } from "@/components/admin/ProductSubmissionQueue";

export default function ProductSubmissionsPage() {
  return (
    <div className="space-y-6">
      <header><p className="text-sm font-semibold uppercase tracking-wider text-primary">Catalog review</p><h1 className="mt-1 font-display text-3xl">Product submissions</h1><p className="mt-2 text-sm text-muted-foreground">Review seller changes before publishing them to customers.</p></header>
      <ProductSubmissionQueue />
    </div>
  );
}

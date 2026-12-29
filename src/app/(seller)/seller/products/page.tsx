import Link from "next/link";
import { getSession } from "@/lib/authz";
import { getAppSettings } from "@/repositories/app-settings.repository";
import { getSellerDashboard } from "@/services/seller-product.service";
import { SellerSubmissionControls } from "@/components/seller/SellerSubmissionControls";
import { SellerProductsManager } from "@/components/seller/SellerProductsManager";

export default async function SellerProductsPage() {
  const session = await getSession();
  if (!session?.user) return null;
  const [{ products, submissions }, settings] = await Promise.all([
    getSellerDashboard(session.user.id),
    getAppSettings(),
  ]);
  const reviewRequired = settings?.productReviewRequired ?? true;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Seller catalog</p>
          <h1 className="mt-1 font-display text-3xl">Products</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {reviewRequired
              ? "Manage simple products. New products and changes remain subject to admin approval."
              : "Manage simple products. New products and changes are published directly."}
          </p>
        </div>
        <Link href="/seller/products/new" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add product</Link>
      </header>

      {products.length === 0 ? (
        <section className="rounded-xl border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            {reviewRequired ? "No products yet. Submit your first product for review." : "No products yet. Add your first product."}
          </p>
          <Link href="/seller/products/new" className="mt-4 inline-block text-sm font-semibold text-primary">Add product</Link>
        </section>
      ) : (
        <SellerProductsManager products={products.map((product) => ({
          id: product.id,
          name: product.name,
          slug: product.slug,
          imageUrl: product.imageUrl,
          price: Number(product.price),
          salePrice: product.salePrice === null ? null : Number(product.salePrice),
          enabled: product.enabled,
          isPublished: product.isPublished,
          category: product.category,
          brand: product.brand,
          submissions: product.submissions,
        }))} />
      )}

      {submissions.length > 0 && (
        <section id="submissions" className="scroll-mt-24 overflow-hidden rounded-xl border bg-card">
          <div className="border-b p-5">
            <h2 className="font-semibold">Product submissions</h2>
            <p className="mt-1 text-sm text-muted-foreground">New and edit submissions awaiting or completing review.</p>
          </div>
          <div className="divide-y">
            {submissions.map((submission) => (
              <article key={submission.id} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-medium">{submission.product?.name ? `Edit: ${submission.product.name}` : submission.slug}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">Submitted {submission.submittedAt.toLocaleString()}</p>
                  {submission.rejectionReason && (
                    <p className="mt-1 text-xs text-destructive">Reason: {submission.rejectionReason}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span className={submission.status === "APPROVED" ? "text-green-700" : submission.status === "REJECTED" ? "text-destructive" : "text-muted-foreground"}>
                    {submission.status}
                  </span>
                  {submission.product?.id && (
                    <Link href={`/seller/products/${submission.product.id}/edit`} className="font-medium text-primary">
                      Open product
                    </Link>
                  )}
                  {!submission.product && submission.status === "PENDING" && (
                    <SellerSubmissionControls submissionId={submission.id} />
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

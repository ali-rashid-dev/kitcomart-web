import Link from "next/link";
import { getSession } from "@/lib/authz";
import { getSellerDashboard } from "@/services/seller-product.service";
import { SellerProductControls } from "@/components/seller/SellerProductControls";
import { SellerSubmissionControls } from "@/components/seller/SellerSubmissionControls";
import { formatCurrency } from "@/lib/currency";

export default async function SellerProductsPage() {
  const session = await getSession();
  if (!session?.user) return null;
  const { products, submissions } = await getSellerDashboard(session.user.id);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Seller catalog</p>
          <h1 className="mt-1 font-display text-3xl">Products</h1>
          <p className="mt-2 text-sm text-muted-foreground">Manage all assigned products and variants. New products and changes remain subject to admin approval.</p>
        </div>
        <Link href="/seller/products/new" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add product</Link>
      </header>

      <section className="overflow-hidden rounded-xl border bg-card">
        {products.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No products yet. Submit your first product for review.</p>
        ) : (
          <div className="divide-y">
            {products.map((product) => (
              <article key={product.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <h2 className="font-semibold">{product.name}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {product.salePrice ? formatCurrency(Number(product.salePrice)) : formatCurrency(Number(product.price))}
                    {" · "}{product.isPublished ? "Published" : "Not published"}
                    {" · "}{product.enabled ? "In stock" : "Out of stock"}
                    {product.submissions.length > 0 ? " · Change pending verification" : ""}
                  </p>
                  {product.variantsEnabled && (
                    <div className="mt-3 space-y-2">
                      {product.variants.map((variant) => (
                        <SellerProductControls
                          key={variant.id}
                          productId={product.id}
                          variantId={variant.id}
                          variantLabel={variant.sku}
                          enabled={variant.isActive}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link href={`/seller/products/${product.id}/edit`} className="self-center text-sm font-medium text-primary">Edit product / variants</Link>
                  <SellerProductControls productId={product.id} enabled={product.enabled} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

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

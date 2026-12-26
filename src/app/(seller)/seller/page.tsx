import Link from "next/link";
import { getSession } from "@/lib/authz";
import { getSellerDashboard } from "@/services/seller-product.service";
import { SellerProductControls } from "@/components/seller/SellerProductControls";
import { SellerSubmissionControls } from "@/components/seller/SellerSubmissionControls";
import { SellerOrderControls } from "@/components/seller/SellerOrderControls";
import { SellerReceiptControls } from "@/components/seller/SellerReceiptControls";
import { formatCurrency } from "@/lib/currency";

export default async function SellerDashboardPage() {
  const session = await getSession();
  if (!session?.user) return null;
  const { products, submissions, orders, returnOrders, settlements } = await getSellerDashboard(session.user.id);

  return (
    <>
      <header id="dashboard" className="scroll-mt-24 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Seller portal</p>
          <h1 className="mt-1 font-display text-3xl">Product dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">Manage stock and submit product changes for admin approval.</p>
        </div>
        <Link href="/seller/products/new" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add product</Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Products</p><p className="mt-2 text-2xl font-semibold">{products.length}</p></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Published</p><p className="mt-2 text-2xl font-semibold">{products.filter((product) => product.isPublished).length}</p></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Submissions awaiting review</p><p className="mt-2 text-2xl font-semibold">{submissions.filter((submission) => submission.status === "PENDING").length}</p></div>
      </section>

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Returns to receive</h2>
          <p className="mt-1 text-sm text-muted-foreground">Confirm the returned items are back with the seller.</p>
        </div>
        {returnOrders.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No returns are waiting for receipt.</p>
        ) : (
          <div className="divide-y">
            {returnOrders.map((order) => (
              <article key={order.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-medium">{order.code}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {order.items.map((item) => `${item.name} × ${(item.verifiedQuantity ?? item.quantity) - item.keptQuantity}`).join(", ")}
                  </p>
                </div>
                <SellerReceiptControls orderId={order.id} kind="return" />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">COD amounts due to you</h2>
          <p className="mt-1 text-sm text-muted-foreground">Confirm each amount when the rider hands over the cash.</p>
        </div>
        {settlements.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No seller cash settlements are waiting for receipt.</p>
        ) : (
          <div className="divide-y">
            {settlements.map((settlement) => (
              <article key={settlement.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-medium">{settlement.order.code}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatCurrency(Number(settlement.sellerDue))} · Rider: {settlement.rider.name}
                  </p>
                </div>
                <SellerReceiptControls orderId={settlement.orderId} kind="settlement" />
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="orders" className="scroll-mt-24 overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Orders to pack</h2>
          <p className="mt-1 text-sm text-muted-foreground">Customer contact details are not shown in the seller portal.</p>
        </div>
        {orders.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No orders are waiting to be packed.</p>
        ) : (
          <div className="divide-y">
            {orders.map((order) => (
              <article key={order.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-medium">{order.code}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{order.status.replaceAll("_", " ")} · {order.createdAt.toLocaleString()}</p>
                  <p className="mt-2 text-sm">{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
                </div>
                <SellerOrderControls orderId={order.id} status={order.status} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section id="products" className="scroll-mt-24 overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b p-5">
          <h2 className="font-semibold">All your products</h2>
          <Link href="/seller/products/new" className="text-sm font-semibold text-primary">Create product</Link>
        </div>
        {products.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No products yet. Submit your first product for review.</p>
        ) : (
          <div className="divide-y">
            {products.map((product) => (
              <article key={product.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <h3 className="font-semibold">{product.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {product.salePrice ? formatCurrency(Number(product.salePrice)) : formatCurrency(Number(product.price))}
                    {" · "}{product.isPublished ? "Published" : "Not published"}
                    {" · "}{product.enabled ? "In stock" : "Out of stock"}
                    {product.submissions.length > 0 ? " · Edit pending approval" : ""}
                  </p>
                  {product.submissions[0] && <p className="mt-1 text-xs text-muted-foreground">An edit is awaiting admin review; the approved version remains visible.</p>}
                  {product.variantsEnabled && (
                    <div className="mt-3 space-y-2">
                      {product.variants.map((variant) => (
                        <div key={variant.id} className="flex flex-wrap items-center gap-2">
                          <SellerProductControls
                            productId={product.id}
                            variantId={variant.id}
                            variantLabel={variant.sku}
                            enabled={variant.isActive}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link href={`/seller/products/${product.id}/edit`} className="self-center text-sm font-medium text-primary">Edit</Link>
                  <SellerProductControls productId={product.id} enabled={product.enabled} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {submissions.length > 0 && (
        <section className="rounded-xl border bg-card">
          <h2 className="border-b p-5 font-semibold">Submission history</h2>
          <div className="divide-y">
            {submissions.map((submission) => (
              <div key={submission.id} className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-medium">{submission.product?.name ? `Edit: ${submission.product.name}` : submission.slug}</p><p className="text-xs text-muted-foreground">Submitted {submission.submittedAt.toLocaleString()}</p></div>
                <div className="text-sm">
                  <span className={submission.status === "APPROVED" ? "text-green-700" : submission.status === "REJECTED" ? "text-destructive" : "text-muted-foreground"}>{submission.status}</span>
                  {submission.rejectionReason && <p className="mt-1 max-w-xl text-xs text-destructive">{submission.rejectionReason}</p>}
                  {!submission.product?.name && submission.status === "PENDING" && <SellerSubmissionControls submissionId={submission.id} />}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

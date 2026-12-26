import Link from "next/link";
import { getSession } from "@/lib/authz";
import { getSellerDashboard } from "@/services/seller-product.service";

export default async function SellerDashboardPage() {
  const session = await getSession();
  if (!session?.user) return null;
  const { products, submissions, orders } = await getSellerDashboard(session.user.id);
  const pendingSubmissions = submissions.filter((submission) => submission.status === "PENDING").length;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Seller portal</p>
          <h1 className="mt-1 font-display text-3xl">Dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">Overview of your catalog and order activity.</p>
        </div>
        <Link href="/seller/products/new" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Add product</Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Products</p><p className="mt-2 text-2xl font-semibold">{products.length}</p></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Published</p><p className="mt-2 text-2xl font-semibold">{products.filter((product) => product.isPublished).length}</p></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Orders to pack</p><p className="mt-2 text-2xl font-semibold">{orders.length}</p></div>
        <Link href="/seller/products#submissions" className="rounded-xl border bg-card p-5 transition hover:border-primary">
          <p className="text-sm text-muted-foreground">Pending reviews</p>
          <p className="mt-2 text-2xl font-semibold">{pendingSubmissions}</p>
        </Link>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/seller/products" className="rounded-xl border bg-card p-5 transition hover:border-primary">
          <h2 className="font-semibold">Manage products</h2>
          <p className="mt-2 text-sm text-muted-foreground">View, edit, and submit all your products and variants.</p>
        </Link>
        <Link href="/seller/orders" className="rounded-xl border bg-card p-5 transition hover:border-primary">
          <h2 className="font-semibold">Manage orders</h2>
          <p className="mt-2 text-sm text-muted-foreground">Pack orders and process returns and settlements.</p>
        </Link>
      </section>
    </>
  );
}

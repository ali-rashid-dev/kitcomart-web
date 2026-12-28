import { getSession } from "@/lib/authz";
import { getSellerDashboard } from "@/services/seller-product.service";
import { SellerOrderControls } from "@/components/seller/SellerOrderControls";

export default async function SellerOrdersPage() {
  const session = await getSession();
  if (!session?.user) return null;
  const { orders } = await getSellerDashboard(session.user.id);

  return (
    <>
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Seller operations</p>
        <h1 className="mt-1 font-display text-3xl">Orders</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pack customer orders.</p>
      </header>

      <section className="overflow-hidden rounded-xl border bg-card">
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
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {order.items.map((item) => (
                      <li key={item.id}>{item.name} × {item.quantity}</li>
                    ))}
                  </ul>
                </div>
                <SellerOrderControls orderId={order.id} status={order.status} />
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

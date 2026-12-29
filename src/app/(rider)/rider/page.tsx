import { getSession } from "@/lib/authz";
import Link from "next/link";
import { listRiderOrders } from "@/repositories/order-workflow.repository";
import { formatCurrency } from "@/lib/currency";
import { RiderOrderControls } from "@/components/rider/RiderOrderControls";

export default async function RiderDashboardPage() {
  const session = await getSession();
  if (!session?.user) return null;

  const orders = await listRiderOrders(session.user.id);

  return (
    <>
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Rider portal</p>
        <h1 className="mt-1 font-display text-3xl">Delivery dashboard</h1>
        <p className="mt-2 text-sm text-muted-foreground">Orders assigned to you and ready for verification or delivery.</p>
      </header>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Assigned orders</p><p className="mt-2 text-2xl font-semibold">{orders.length}</p></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">To verify</p><p className="mt-2 text-2xl font-semibold">{orders.filter((order) => order.status === "PACKED" || order.status === "VERIFYING").length}</p></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">Out for delivery</p><p className="mt-2 text-2xl font-semibold">{orders.filter((order) => order.status === "OUT_FOR_DELIVERY").length}</p></div>
      </section>
      <section className="space-y-4">
        <h2 className="font-semibold">Assigned orders</h2>
        {orders.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">There are no active orders assigned to you.</div>
        ) : orders.map((order) => (
          <article key={order.id} className="rounded-xl border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">
                  <Link href={`/rider/orders/${order.id}`} className="hover:text-primary hover:underline">
                    Order {order.code}
                  </Link>
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{order.status.replaceAll("_", " ")}</p>
              </div>
              <p className="font-semibold">{formatCurrency(Number(order.total))}</p>
            </div>
            <p className="mt-4 text-sm">{order.fullName} · <a href={`tel:${order.phone}`} className="text-primary underline">{order.phone}</a></p>
            <p className="mt-1 text-sm text-muted-foreground">{order.house}, {order.street}, {order.area}, {order.city} {order.postal}</p>
            <ul className="mt-4 space-y-1 border-t pt-3 text-sm">
              {order.items.map((item) => <li key={item.id}>{item.name} — {item.verifiedQuantity ?? item.quantity} {item.unit}</li>)}
            </ul>
            <RiderOrderControls
              orderId={order.id}
              status={order.status}
              called={order.customerCalledAt !== null}
              customerPhone={order.phone}
              items={order.items.map((item) => ({
                id: item.id,
                name: item.name,
                quantity: item.quantity,
                verifiedQuantity: item.verifiedQuantity,
                keptQuantity: item.keptQuantity,
                unit: item.unit,
              }))}
            />
          </article>
        ))}
      </section>
    </>
  );
}

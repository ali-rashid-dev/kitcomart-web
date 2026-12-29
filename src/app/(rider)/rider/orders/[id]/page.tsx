import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { getSession } from "@/lib/authz";
import { formatCurrency } from "@/lib/currency";
import { getRiderOrder } from "@/repositories/order-workflow.repository";
import { RiderOrderControls } from "@/components/rider/RiderOrderControls";

export default async function RiderOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session?.user) return null;

  const { id } = await params;
  const order = await getRiderOrder(id, session.user.id);
  if (!order) notFound();

  return (
    <div className="space-y-6">
      <Link href="/rider" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ChevronLeft aria-hidden="true" className="size-4" />
        Back to delivery dashboard
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">Delivery detail</p>
          <h1 className="mt-1 font-display text-3xl">Order {order.code}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{order.status.replaceAll("_", " ")}</p>
        </div>
        <p className="font-semibold">{formatCurrency(Number(order.total))}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Customer</h2>
          <div className="mt-3 space-y-1 text-sm">
            <p className="font-medium">{order.fullName}</p>
            <p>
              <a href={`tel:${order.phone}`} className="text-primary underline">{order.phone}</a>
            </p>
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Delivery address</h2>
          <address className="mt-3 text-sm not-italic text-muted-foreground">
            {order.house}, {order.street}<br />
            {order.area}, {order.city} {order.postal}
            {order.notes && <p className="mt-2">Note: {order.notes}</p>}
          </address>
        </section>
      </div>

      <section className="rounded-xl border bg-card p-5">
        <h2 className="font-semibold">Order items</h2>
        <ul className="mt-4 divide-y text-sm">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-muted-foreground">{item.unit}</p>
              </div>
              <p>{item.verifiedQuantity ?? item.quantity} {item.unit}</p>
            </li>
          ))}
        </ul>
      </section>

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
    </div>
  );
}

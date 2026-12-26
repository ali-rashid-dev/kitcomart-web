import { getSession } from "@/lib/authz";
import { getSellerDashboard } from "@/services/seller-product.service";
import { SellerOrderControls } from "@/components/seller/SellerOrderControls";
import { SellerReceiptControls } from "@/components/seller/SellerReceiptControls";
import { formatCurrency } from "@/lib/currency";

export default async function SellerOrdersPage() {
  const session = await getSession();
  if (!session?.user) return null;
  const { orders, returnOrders, settlements } = await getSellerDashboard(session.user.id);

  return (
    <>
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Seller operations</p>
        <h1 className="mt-1 font-display text-3xl">Orders</h1>
        <p className="mt-2 text-sm text-muted-foreground">Pack customer orders and process returns and COD settlements.</p>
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
                  <p className="mt-2 text-sm">{order.items.map((item) => `${item.name} × ${item.quantity}`).join(", ")}</p>
                </div>
                <SellerOrderControls orderId={order.id} status={order.status} />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="border-b p-5">
          <h2 className="font-semibold">Returns to receive</h2>
          <p className="mt-1 text-sm text-muted-foreground">Confirm returned items are back with the seller.</p>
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
    </>
  );
}

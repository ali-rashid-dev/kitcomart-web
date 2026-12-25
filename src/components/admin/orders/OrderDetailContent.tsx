"use client";

import { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTransition } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  Package,
  Phone,
  Printer,
  User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { Order, OrderStatus } from "@/lib/orders/types";
import {
  formatDateTime,
  formatDeliveryDeadline,
  formatDeliveryDate,
  isRollingDeliverySlot,
} from "@/lib/orders/types";
import {
  STATUS_CONFIG,
} from "./admin-orders-config";
import {
  assignOrderRiderAction,
  getAdminOrderDetailAction,
  getAssignableRidersAction,
} from "@/app/(admin-plane)/admin/orders/actions";

export function OrderDetailContent({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPrintSlip, setShowPrintSlip] = useState(false);
  const [riders, setRiders] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [selectedRiderId, setSelectedRiderId] = useState("");
  const [isAssigning, startAssigning] = useTransition();

  const fetchOrder = useCallback(async () => {
    setLoading(true);
    const [res, ridersRes] = await Promise.all([
      getAdminOrderDetailAction(orderId),
      getAssignableRidersAction(),
    ]);
    if (res.success) {
      setOrder(res.data);
      setSelectedRiderId(res.data.riderId ?? "");
    } else {
      toast.error(res.error.message);
      router.push("/admin/orders");
    }
    if (ridersRes.success) setRiders(ridersRes.data);
    else toast.error(ridersRes.error.message);
    setLoading(false);
  }, [orderId, router]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  function assignRider() {
    if (!order || !selectedRiderId) return;
    startAssigning(async () => {
      const result = await assignOrderRiderAction({ orderId: order.id, riderId: selectedRiderId });
      if (!result.success) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Rider assigned to the order.");
      await fetchOrder();
    });
  }

  if (loading || !order) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-36" />
        </div>
        <div className="p-6 rounded-xl border border-border bg-card space-y-4">
          <div className="flex justify-between items-center">
            <Skeleton className="h-7 w-40" />
            <Skeleton className="h-8 w-32" />
          </div>
          <Skeleton className="h-4 w-48" />
        </div>
        <Skeleton className="h-32 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  const StatusIcon = STATUS_CONFIG[order.status].icon;

  return (
    <div className="space-y-6 pb-12 max-w-4xl mx-auto">
      {/* Back Button */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/admin/orders")}
          className="gap-2 text-muted-foreground hover:text-foreground -ml-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Orders
        </Button>
      </div>

      {/* Header Card */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-2xl font-bold tracking-tight text-foreground">
                {order.code}
              </span>
              <Badge
                variant="outline"
                className={`${STATUS_CONFIG[order.status].bg} ${STATUS_CONFIG[order.status].text} ${STATUS_CONFIG[order.status].border} px-3 py-1 font-medium flex items-center gap-1.5 text-xs`}
              >
                <StatusIcon className="h-3.5 w-3.5" />
                {STATUS_CONFIG[order.status].label}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Placed on {formatDateTime(order.placedAt)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPrintSlip(true)}
              className="gap-1.5 text-xs"
            >
              <Printer className="h-3.5 w-3.5" />
              Print Packing Slip
            </Button>
          </div>
        </div>
      </div>

      <p className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
        Order workflow updates are limited to the seller and assigned rider.
      </p>

      {(order.status === "packed" || ((!order.riderId) && (order.status === "confirmed" || order.status === "out_for_delivery"))) && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h4 className="text-sm font-semibold">Assign a rider</h4>
          <p className="mt-1 text-xs text-muted-foreground">Only active riders assigned to this store can receive eligible orders.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <select
              aria-label="Assigned rider"
              value={selectedRiderId}
              onChange={(event) => setSelectedRiderId(event.target.value)}
              className="h-10 min-w-64 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select a rider</option>
              {riders.map((rider) => (
                <option key={rider.id} value={rider.id}>{rider.name} ({rider.email})</option>
              ))}
            </select>
            <Button
              size="sm"
              onClick={assignRider}
              disabled={isAssigning || !selectedRiderId || selectedRiderId === order.riderId}
            >
              {isAssigning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {order.riderId ? "Change rider" : "Assign rider"}
            </Button>
          </div>
        </section>
      )}
      {order.riderId && order.status !== "packed" && (
        <p className="rounded-xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
          This order has been assigned to a rider.
        </p>
      )}

      {/* Customer & Shipping Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border p-4 space-y-3 bg-card">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <User className="h-4 w-4 text-primary" /> Customer Details
          </h4>

          <div className="space-y-2 text-sm">
            <div className="font-semibold text-foreground">{order.address.fullName}</div>
            <div className="flex items-center gap-2 text-muted-foreground text-xs">
              <Phone className="h-3.5 w-3.5 text-primary" />
              <span>{order.address.phone}</span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border p-4 space-y-3 bg-card">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" /> Shipping Address &amp; Delivery
          </h4>

          <div className="space-y-1.5 text-xs text-foreground">
            <p className="font-medium">
              {order.address.house}, {order.address.street}
            </p>
            <p className="text-muted-foreground">
              {order.address.area}, {order.address.city} - {order.address.postal}
            </p>

            <div className="pt-2 flex items-center gap-2 text-primary font-medium text-xs">
              <Calendar className="h-3.5 w-3.5" />
              <span>
                {isRollingDeliverySlot(order.deliverySlot)
                  ? `Deliver by ${formatDeliveryDeadline(order.deliveryDate)}`
                  : `${formatDeliveryDate(order.deliveryDate)} (${order.deliverySlot})`}
              </span>
            </div>

            {order.address.notes && (
              <div className="mt-2 text-xs bg-muted/40 p-2 rounded-md italic text-muted-foreground">
                &ldquo;{order.address.notes}&rdquo;
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Items Breakdown */}
      <div className="rounded-xl border border-border overflow-hidden bg-card">
        <div className="bg-muted/40 px-4 py-2.5 border-b border-border font-medium text-xs text-muted-foreground flex justify-between">
          <span>Order Items ({order.items.length})</span>
          <span>Unit Price & Subtotal</span>
        </div>

        <div className="divide-y divide-border">
          {order.items.map((item, idx) => (
            <div key={idx} className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative h-12 w-12 shrink-0 rounded-lg border border-border bg-accent overflow-hidden grid place-items-center">
                  {item.image && item.image.startsWith("http") ? (
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      className="object-cover"
                    />
                  ) : (
                    <Package className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.quantity} × {item.unit}
                  </p>
                  {item.sku && <p className="text-[10px] font-mono text-muted-foreground">SKU: {item.sku}</p>}
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-sm font-semibold text-foreground">
                  Rs {Math.round(item.price * item.quantity)}
                </p>
                <p className="text-xs text-muted-foreground">Rs {Math.round(item.price)} each</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-muted/20 p-4 border-t border-border space-y-2 text-xs">
          {order.discountAmount && order.discountAmount > 0 ? (
            <>
              <div className="flex justify-between text-muted-foreground">
                <span>Original Subtotal (MRP)</span>
                <span className="line-through">Rs {Math.round(order.originalSubtotal ?? order.subtotal + order.discountAmount)}</span>
              </div>
              <div className="flex justify-between text-destructive font-medium">
                <span className="flex items-center gap-1.5">
                  Discount Savings
                  <Badge variant="destructive" className="text-[10px] px-1 py-0 font-bold">
                    {order.discountPercent}% OFF
                  </Badge>
                </span>
                <span>− Rs {Math.round(order.discountAmount)}</span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between text-muted-foreground">
            <span>Items Subtotal</span>
            <span>Rs {Math.round(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Delivery Fee</span>
            <span>{order.deliveryFee === 0 ? "FREE" : `Rs ${Math.round(order.deliveryFee)}`}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Platform Fee</span>
            <span>Rs {Math.round(order.platformFee ?? 20)}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-foreground pt-2 border-t border-border">
            <span>Total Order Amount</span>
            <span className="text-primary font-serif">Rs {Math.round(order.total)}</span>
          </div>
        </div>
      </div>

      {/* Timeline & Audit Logs */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" /> Order Timeline & Audit Logs
        </h4>

        <div className="space-y-3 pt-1">
          {order.timeline.map((evt, idx) => {
            const EvtIcon = STATUS_CONFIG[evt.status]?.icon || CheckCircle2;
            return (
              <div key={idx} className="flex items-start gap-3 text-xs">
                <div
                  className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${STATUS_CONFIG[evt.status]?.bg || "bg-muted"} ${STATUS_CONFIG[evt.status]?.text || "text-foreground"}`}
                >
                  <EvtIcon className="h-3.5 w-3.5" />
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <span className="font-semibold text-foreground capitalize">
                    {STATUS_CONFIG[evt.status]?.label || evt.status}
                  </span>
                  <p className="text-muted-foreground">{formatDateTime(evt.at)}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Printable Slip Dialog */}
      <Dialog open={showPrintSlip} onOpenChange={setShowPrintSlip}>
        <DialogContent className="max-w-2xl bg-surface text-text-primary p-8 printable-slip">
          <div className="space-y-6">
            <div className="flex justify-between items-start border-b border-gray-300 pb-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-gray-900">KitcoMart</h2>
                <p className="text-xs text-gray-500">Order Delivery & Packing Slip</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-lg font-bold">{order.code}</p>
                <p className="text-xs text-gray-500">Date: {formatDateTime(order.placedAt)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs border-b border-gray-300 pb-4">
              <div>
                <p className="font-bold text-gray-700 uppercase">Customer Information</p>
                <p className="font-semibold">{order.address.fullName}</p>
                <p>{order.address.phone}</p>
              </div>
              <div>
                <p className="font-bold text-gray-700 uppercase">Delivery Deadline & Address</p>
                <p>
                  {isRollingDeliverySlot(order.deliverySlot)
                    ? `Deliver by ${formatDeliveryDeadline(order.deliveryDate)}`
                    : `${formatDeliveryDate(order.deliveryDate)} (${order.deliverySlot})`}
                </p>
                <p>
                  {order.address.house}, {order.address.street}
                </p>
                <p>
                  {order.address.area}, {order.address.city}
                </p>
              </div>
            </div>

            <div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-gray-300 font-bold">
                    <th className="py-2">Item Description</th>
                    <th className="py-2 text-center">Qty</th>
                    <th className="py-2 text-right">Price</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {order.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 font-medium">
                        {item.name} — {item.unit}{item.sku ? ` (SKU: ${item.sku})` : ""}
                      </td>
                      <td className="py-2 text-center">{item.quantity}</td>
                      <td className="py-2 text-right">Rs {Math.round(item.price)}</td>
                      <td className="py-2 text-right">Rs {Math.round(item.price * item.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-300 pt-3 text-xs space-y-1 text-right">
              <p>Subtotal: Rs {Math.round(order.subtotal)}</p>
              <p>Delivery: {order.deliveryFee === 0 ? "FREE" : `Rs ${Math.round(order.deliveryFee)}`}</p>
              <p className="text-sm font-bold text-gray-900 pt-1">Total: Rs {Math.round(order.total)}</p>
            </div>

            <div className="pt-6 text-center text-[10px] text-gray-500 border-t border-gray-200">
              Thank you for ordering with KitcoMart. If you have questions, please contact customer support.
            </div>

            <div className="no-print flex justify-end gap-2 pt-2">
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-1.5" /> Print Now
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  cancelRiderOrderAction,
  deliverOrderAction,
  dispatchOrderAction,
  recordCustomerCallAction,
  returnOrderAction,
  verifyOrderItemsAction,
} from "@/app/(rider)/rider/actions";

export interface RiderOrderLine {
  id: string;
  name: string;
  quantity: number;
  verifiedQuantity: number | null;
  keptQuantity: number;
  unit: string;
}

export function RiderOrderControls({
  orderId,
  status,
  called,
  customerPhone,
  items,
}: {
  orderId: string;
  status: string;
  called: boolean;
  customerPhone: string;
  items: RiderOrderLine[];
}) {
  const [isPending, startTransition] = useTransition();
  const [verification, setVerification] = useState(
    items.map((item) => ({ itemId: item.id, quantity: item.quantity, reason: "" })),
  );
  const [kept, setKept] = useState(
    items.map((item) => ({
      itemId: item.id,
      quantity: item.verifiedQuantity ?? item.quantity,
      reason: "",
    })),
  );
  const [reason, setReason] = useState("");

  function run(action: () => Promise<{ success: boolean; error?: { message: string }; message?: string }>) {
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        if (result.message) toast.success(result.message);
        window.location.reload();
      } else {
        toast.error(result.error?.message ?? "The order could not be updated.");
      }
    });
  }

  const buttonClass =
    "rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50";
  const secondaryButtonClass =
    "rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50";

  if (status === "PACKED") {
    return (
      <div className="mt-5 flex flex-wrap gap-3 border-t pt-4">
        <a href={`tel:${customerPhone}`} className={secondaryButtonClass}>Call {customerPhone}</a>
        <button
          type="button"
          className={buttonClass}
          disabled={isPending}
          onClick={() => run(() => recordCustomerCallAction(orderId))}
        >
          I called the customer — start verification
        </button>
      </div>
    );
  }

  if (status === "VERIFYING") {
    return (
      <div className="mt-5 space-y-4 border-t pt-4">
        <p className="text-sm font-medium text-primary">
          {called ? "Customer call recorded. Confirm each available quantity." : "Call the customer before making changes."}
        </p>
        <div className="space-y-3">
          {verification.map((line, index) => {
            const ordered = items[index]?.quantity ?? line.quantity;
            const changed = line.quantity !== ordered;
            return (
              <div key={line.itemId} className="grid gap-2 sm:grid-cols-[1fr_100px_1.5fr] sm:items-center">
                <label htmlFor={`${orderId}-${line.itemId}`} className="text-sm">{items[index]?.name}</label>
                <input
                  id={`${orderId}-${line.itemId}`}
                  aria-label={`${items[index]?.name} quantity verified`}
                  type="number"
                  min={0}
                  max={ordered}
                  value={line.quantity}
                  disabled={isPending}
                  onChange={(event) => setVerification((current) => current.map((entry, i) =>
                    i === index ? { ...entry, quantity: Number(event.target.value) } : entry
                  ))}
                  className="h-10 rounded-md border bg-background px-2 text-sm"
                />
                <input
                  aria-label={`Reason for changing ${items[index]?.name}`}
                  value={line.reason}
                  disabled={!changed || isPending}
                  onChange={(event) => setVerification((current) => current.map((entry, i) =>
                    i === index ? { ...entry, reason: event.target.value } : entry
                  ))}
                  placeholder={changed ? "Reason required for quantity change" : "No change"}
                  className="h-10 rounded-md border bg-background px-2 text-sm disabled:bg-muted"
                />
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={buttonClass}
            disabled={isPending || verification.some((line, index) => {
              const changed = line.quantity !== items[index]?.quantity;
              return line.quantity < 0 || line.quantity > (items[index]?.quantity ?? 0) || (changed && !line.reason.trim());
            })}
            onClick={() => run(() => verifyOrderItemsAction(orderId, verification))}
          >
            Confirm verified items
          </button>
          <div className="flex gap-2">
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Cancellation reason"
              className="h-10 rounded-md border bg-background px-3 text-sm"
            />
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={isPending || reason.trim().length < 3}
              onClick={() => run(() => cancelRiderOrderAction(orderId, reason))}
            >
              Cancel after call
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === "CONFIRMED") {
    if (!called) {
      return (
        <div className="mt-5 flex flex-wrap gap-3 border-t pt-4">
          <a href={`tel:${customerPhone}`} className={secondaryButtonClass}>Call {customerPhone}</a>
          <button
            type="button"
            className={buttonClass}
            disabled={isPending}
            onClick={() => run(() => recordCustomerCallAction(orderId))}
          >
            Record customer call
          </button>
        </div>
      );
    }
    return (
      <div className="mt-5 flex flex-wrap gap-3 border-t pt-4">
        <button
          type="button"
          className={buttonClass}
          disabled={isPending}
          onClick={() => run(() => dispatchOrderAction(orderId))}
        >
          Start delivery
        </button>
        <div className="flex gap-2">
          <input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Cancellation reason"
            className="h-10 rounded-md border bg-background px-3 text-sm"
          />
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={isPending || reason.trim().length < 3}
            onClick={() => run(() => cancelRiderOrderAction(orderId, reason))}
          >
            Cancel after call
          </button>
        </div>
      </div>
    );
  }

  if (status === "OUT_FOR_DELIVERY") {
    if (!called) {
      return (
        <div className="mt-5 flex flex-wrap gap-3 border-t pt-4">
          <a href={`tel:${customerPhone}`} className={secondaryButtonClass}>Call {customerPhone}</a>
          <button
            type="button"
            className={buttonClass}
            disabled={isPending}
            onClick={() => run(() => recordCustomerCallAction(orderId))}
          >
            Record customer call
          </button>
        </div>
      );
    }
    return (
      <div className="mt-5 space-y-4 border-t pt-4">
        <button
          type="button"
          className={buttonClass}
          disabled={isPending}
          onClick={() => run(() => deliverOrderAction(orderId))}
        >
          Delivered — collect cash
        </button>
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer text-sm font-semibold">Record a return or refused delivery</summary>
          <p className="mt-2 text-xs text-muted-foreground">
            Record items kept by the customer. Returned-order fee settlement requires a policy decision and is not calculated yet.
          </p>
          <div className="mt-3 space-y-3">
            {kept.map((line, index) => {
              const maximum = items[index]?.verifiedQuantity ?? items[index]?.quantity ?? line.quantity;
              const changed = line.quantity !== maximum;
              return (
                <div key={line.itemId} className="grid gap-2 sm:grid-cols-[1fr_100px_1.5fr] sm:items-center">
                  <label htmlFor={`kept-${orderId}-${line.itemId}`} className="text-sm">{items[index]?.name}</label>
                  <input
                    id={`kept-${orderId}-${line.itemId}`}
                    aria-label={`${items[index]?.name} quantity kept by customer`}
                    type="number"
                    min={0}
                    max={maximum}
                    value={line.quantity}
                    disabled={isPending}
                    onChange={(event) => setKept((current) => current.map((entry, i) =>
                      i === index ? { ...entry, quantity: Number(event.target.value) } : entry
                    ))}
                    className="h-10 rounded-md border bg-background px-2 text-sm"
                  />
                  <input
                    aria-label={`Reason for return of ${items[index]?.name}`}
                    value={line.reason}
                    disabled={!changed || isPending}
                    onChange={(event) => setKept((current) => current.map((entry, i) =>
                      i === index ? { ...entry, reason: event.target.value } : entry
                    ))}
                    placeholder={changed ? "Reason required for quantity change" : "No change"}
                    className="h-10 rounded-md border bg-background px-2 text-sm disabled:bg-muted"
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Return reason"
              className="h-10 rounded-md border bg-background px-3 text-sm"
            />
            <button
              type="button"
              className={secondaryButtonClass}
              disabled={isPending || reason.trim().length < 3 || kept.some((line, index) => {
                const maximum = items[index]?.verifiedQuantity ?? items[index]?.quantity ?? 0;
                return line.quantity < 0 || line.quantity > maximum || (line.quantity !== maximum && !line.reason.trim());
              })}
              onClick={() => run(() => returnOrderAction(orderId, kept, reason))}
            >
              Confirm return
            </button>
          </div>
        </details>
      </div>
    );
  }

  return null;
}

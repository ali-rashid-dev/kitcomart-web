"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAuthError, requireRider, type AuthActionResult } from "@/lib/authz";
import {
  cancelRiderOrder,
  deliverRiderOrder,
  dispatchRiderOrder,
  recordRiderCustomerCall,
  returnRiderOrder,
  verifyRiderOrderItems,
} from "@/repositories/order-workflow.repository";

type RiderErrorCode = "VALIDATION_ERROR" | "ORDER_NOT_AVAILABLE" | "DATABASE_ERROR";
type RiderResult = AuthActionResult<never, RiderErrorCode>;

function buildError<T = never>(
  code: RiderErrorCode | "UNAUTHORIZED" | "FORBIDDEN" | "DATABASE_ERROR",
  message: string,
): AuthActionResult<T, RiderErrorCode> {
  return { success: false, error: { code, message } };
}

async function riderSession() {
  return requireRider<RiderErrorCode, RiderResult>(buildError);
}

const idSchema = z.string().trim().min(1).max(100);
const reasonSchema = z.string().trim().min(3).max(500);
const orderLineSchema = z.object({
  itemId: idSchema,
  quantity: z.number().int().min(0),
  reason: z.string().trim().max(500).optional(),
});
const orderLinesSchema = z.array(orderLineSchema).min(1).max(1000);

async function handleRiderAction(
  orderId: string,
  operation: (riderId: string) => Promise<boolean>,
  successMessage: string,
) {
  const authResult = await riderSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(orderId).success) return buildError("VALIDATION_ERROR", "Invalid order ID.");

  try {
    if (!(await operation(authResult.userId))) {
      return buildError("ORDER_NOT_AVAILABLE", "This order is no longer available for that action.");
    }
    revalidatePath("/rider");
    revalidatePath("/seller");
    revalidatePath("/admin/orders");
    revalidatePath("/orders");
    return { success: true as const, data: null, message: successMessage };
  } catch (error) {
    console.error("[RiderAction] Order workflow operation failed.", error);
    return buildError("DATABASE_ERROR", "The order could not be updated. Please try again.");
  }
}

export async function recordCustomerCallAction(orderId: string) {
  return handleRiderAction(
    orderId,
    (riderId) => recordRiderCustomerCall(orderId, riderId),
    "Customer call recorded.",
  );
}

export async function verifyOrderItemsAction(orderId: string, input: unknown) {
  const parsed = orderLinesSchema.safeParse(input);
  if (!parsed.success) return buildError("VALIDATION_ERROR", "Provide a valid quantity for every order item.");
  if (parsed.data.some((line) => line.reason && line.reason.length > 500)) {
    return buildError("VALIDATION_ERROR", "An item change reason is too long.");
  }
  return handleRiderAction(
    orderId,
    (riderId) => verifyRiderOrderItems(orderId, riderId, parsed.data),
    "Verified items saved.",
  );
}

export async function cancelRiderOrderAction(orderId: string, reason: string) {
  const parsed = reasonSchema.safeParse(reason);
  if (!parsed.success) return buildError("VALIDATION_ERROR", "Enter a reason before cancelling the order.");
  return handleRiderAction(
    orderId,
    (riderId) => cancelRiderOrder(orderId, riderId, parsed.data),
    "Order cancelled.",
  );
}

export async function dispatchOrderAction(orderId: string) {
  return handleRiderAction(
    orderId,
    (riderId) => dispatchRiderOrder(orderId, riderId),
    "Order marked out for delivery.",
  );
}

export async function deliverOrderAction(orderId: string) {
  return handleRiderAction(
    orderId,
    (riderId) => deliverRiderOrder(orderId, riderId),
    "Delivery confirmed.",
  );
}

export async function returnOrderAction(orderId: string, input: unknown, reason: string) {
  const parsedLines = orderLinesSchema.safeParse(input);
  const parsedReason = reasonSchema.safeParse(reason);
  if (!parsedLines.success || !parsedReason.success) {
    return buildError("VALIDATION_ERROR", "Enter a return reason and a valid kept quantity for every item.");
  }
  return handleRiderAction(
    orderId,
    (riderId) => returnRiderOrder(orderId, riderId, parsedLines.data, parsedReason.data),
    "Return recorded for seller receipt.",
  );
}

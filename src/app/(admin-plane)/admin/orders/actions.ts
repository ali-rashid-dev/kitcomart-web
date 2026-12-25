"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, isAuthError } from "@/lib/authz";
import {
  getAdminOrders,
  getAdminOrderStats,
  getAdminOrderDetail,
} from "@/services/order.service";
import { getAdminOrdersSchema } from "@/validations/order";
import { z } from "zod";
import { assignOrderToRider, listActiveRiders } from "@/repositories/order-workflow.repository";
import type { Order } from "@/lib/orders/types";
import type { AdminOrderStats } from "@/repositories/order.repository";

export type AdminOrderActionErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "DATABASE_ERROR"
  | "UNKNOWN_ERROR";

export type AdminOrderActionError = {
  code: AdminOrderActionErrorCode;
  message: string;
  details?: Record<string, string>;
};

export type AdminOrderActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: AdminOrderActionError };

function buildError(
  code: AdminOrderActionErrorCode,
  message: string,
  details?: Record<string, string>
): AdminOrderActionResult<never> {
  return {
    success: false,
    error: { code, message, details },
  };
}

export async function getAdminOrdersAction(params: {
  search?: string;
  status?: string;
  deliveryDate?: string;
  page?: number;
  limit?: number;
}): Promise<AdminOrderActionResult<{ items: Order[]; totalItems: number; totalPages: number }>> {
  const authCheck = await requireAdmin<AdminOrderActionErrorCode, AdminOrderActionResult<never>>(buildError);
  if (isAuthError(authCheck)) return authCheck;

  const parsed = getAdminOrdersSchema.safeParse(params);
  if (!parsed.success) {
    const fieldErrors = parsed.error.flatten().fieldErrors;
    const normalizedDetails = Object.fromEntries(
      Object.entries(fieldErrors).map(([key, messages]) => [key, messages?.join("; ") ?? "Invalid value"])
    );

    return buildError("VALIDATION_ERROR", "Invalid filters provided for orders.", normalizedDetails);
  }

  try {
    const result = await getAdminOrders(parsed.data as any);
    return { success: true, data: result };
  } catch (error) {
    console.error("Failed to fetch admin orders:", error);
    return buildError("DATABASE_ERROR", "Failed to retrieve orders.");
  }
}

export async function getAdminOrderStatsAction(): Promise<AdminOrderActionResult<AdminOrderStats>> {
  const authCheck = await requireAdmin<AdminOrderActionErrorCode, AdminOrderActionResult<never>>(buildError);
  if (isAuthError(authCheck)) return authCheck;

  try {
    const stats = await getAdminOrderStats();
    return { success: true, data: stats };
  } catch (error) {
    console.error("Failed to fetch admin order stats:", error);
    return buildError("DATABASE_ERROR", "Failed to retrieve order statistics.");
  }
}

export async function getAdminOrderDetailAction(orderId: string): Promise<AdminOrderActionResult<Order>> {
  const authCheck = await requireAdmin<AdminOrderActionErrorCode, AdminOrderActionResult<never>>(buildError);
  if (isAuthError(authCheck)) return authCheck;

  try {
    const order = await getAdminOrderDetail(orderId);
    if (!order) {
      return buildError("NOT_FOUND", `Order "${orderId}" not found.`);
    }

    export async function getAssignableRidersAction(): Promise<
      AdminOrderActionResult<Array<{ id: string; name: string; email: string }>>
    > {
      const authCheck = await requireAdmin<AdminOrderActionErrorCode, AdminOrderActionResult<never>>(buildError);
      if (isAuthError(authCheck)) return authCheck;
      try {
        return { success: true, data: await listActiveRiders() };
      } catch (error) {
        console.error("Failed to fetch riders:", error);
        return buildError("DATABASE_ERROR", "Failed to retrieve available riders.");
      }
    }

    export async function assignOrderRiderAction(input: unknown): Promise<AdminOrderActionResult<null>> {
      const authCheck = await requireAdmin<AdminOrderActionErrorCode, AdminOrderActionResult<never>>(buildError);
      if (isAuthError(authCheck)) return authCheck;
      const parsed = z.object({
        orderId: z.string().trim().min(1).max(100),
        riderId: z.string().trim().min(1).max(100),
      }).safeParse(input);
      if (!parsed.success) {
        return buildError("VALIDATION_ERROR", "Select a valid rider and order.");
      }
      try {
        const assigned = await assignOrderToRider(parsed.data.orderId, parsed.data.riderId, authCheck.userId);
        if (!assigned) return buildError("VALIDATION_ERROR", "Only packed orders can be assigned to an active rider.");
        revalidatePath("/admin/orders");
        revalidatePath(`/admin/orders/${parsed.data.orderId}`);
        revalidatePath("/rider");
        return { success: true, data: null };
      } catch (error) {
        console.error("Failed to assign order rider:", error);
        return buildError("DATABASE_ERROR", "Failed to assign this order to the rider.");
      }
    }
    return { success: true, data: order };
  } catch (error) {
    console.error("Failed to fetch order detail:", error);
    return buildError("DATABASE_ERROR", "Failed to retrieve order details.");
  }
}

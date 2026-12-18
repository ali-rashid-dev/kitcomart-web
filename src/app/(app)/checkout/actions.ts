"use server";

import { headers } from "next/headers";
import { requireCustomer } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/http";
import {
  placeOrder,
  EmptyCartError,
  InsufficientStockError,
} from "@/services/order.service";
import { placeOrderSchema, type PlaceOrderInput } from "@/validations/order";
import type { Order } from "@/lib/orders/types";

export type OrderActionErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "EMPTY_CART"
  | "INSUFFICIENT_STOCK"
  | "VALIDATION_ERROR"
  | "DATABASE_ERROR"
  | "UNKNOWN_ERROR";

export type OrderActionError = {
  code: OrderActionErrorCode;
  message: string;
  fieldErrors?: Record<string, string>;
};

export type OrderActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: OrderActionError };

function buildError(
  code: OrderActionErrorCode,
  message: string,
  fieldErrors?: Record<string, string>
): OrderActionResult<never> {
  return {
    success: false,
    error: {
      code,
      message,
      fieldErrors,
    },
  };
}

export async function placeOrderAction(
  input: PlaceOrderInput
): Promise<OrderActionResult<Order>> {
  try {
    const reqHeaders = await headers();
    const { userId } = await requireCustomer(reqHeaders);

    const parsed = placeOrderSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const fieldName = issue.path[0] as string;
        if (fieldName && !fieldErrors[fieldName]) {
          fieldErrors[fieldName] = issue.message;
        }
      }
      return buildError("VALIDATION_ERROR", "Please fill in all required fields correctly.", fieldErrors);
    }

    const order = await placeOrder(userId, parsed.data);
    return { success: true, data: order };
  } catch (error) {
    if (error instanceof ApiError) {
      return buildError(error.status === 401 ? "UNAUTHORIZED" : "FORBIDDEN", error.message);
    }
    if (error instanceof EmptyCartError) {
      return buildError("EMPTY_CART", error.message);
    }
    if (error instanceof InsufficientStockError) {
      return buildError("INSUFFICIENT_STOCK", error.message);
    }
    console.error("Failed to place order:", error);
    return buildError("DATABASE_ERROR", "Something went wrong while placing your order. Please try again.");
  }
}

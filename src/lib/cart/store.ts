"use client";

import { useSyncExternalStore } from "react";
import type { CartLine, CartState, CartTotals } from "./types";
import {
  getCartAction,
  addToCartAction,
  updateCartQuantityAction,
  removeFromCartAction,
  clearCartAction,
} from "@/app/(app)/cart/actions";
import {
  calculateDeliveryFee,
  calculatePlatformFee,
  DEFAULT_DELIVERY_FEE,
  DEFAULT_SERVICE_CHARGE,
} from "@/lib/orders/eligibility";

export type PendingKind = "update" | "remove";

export function getCartLineKey(productId: string): string {
  return productId;
}

export function mergeCartLines(lines: CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();

  for (const line of lines) {
    const existing = merged.get(line.productId);
    if (!existing) {
      merged.set(line.productId, { ...line });
      continue;
    }

    existing.quantity = Math.min(99, existing.quantity + line.quantity);
  }

  return [...merged.values()].map((line) => {
    const effectivePrice = line.effectivePrice ?? (line.salePrice && line.salePrice < line.price ? line.salePrice : line.price);
    return {
      ...line,
      total: Math.round(effectivePrice * line.quantity * 100) / 100,
      originalTotal: Math.round(line.price * line.quantity * 100) / 100,
    };
  });
}

function mergedCartTotals(lines: CartLine[], totals: CartTotals): CartTotals {
  const calculated = cartTotals(lines, {
    deliveryFee: totals.deliveryFee,
    serviceCharge: totals.platformFee,
  });
  return {
    ...calculated,
    tax: totals.tax,
  };
}

const initialState: CartState = {
  status: "idle",
  lines: [],
  totals: {
    subtotal: 0,
    originalSubtotal: 0,
    discountAmount: 0,
    discountPercent: 0,
    deliveryFee: 0,
    platformFee: 0,
    tax: 0,
    total: 0,
    itemCount: 0,
  },
  pending: {},
};

let currentState: CartState = initialState;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function updateState(updater: (prev: CartState) => CartState) {
  currentState = updater(currentState);
  emitChange();
}

let isInitialLoading = false;

export const cartStore = {
  getSnapshot(): CartState {
    return currentState;
  },

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  async load(force = false) {
    if (currentState.status === "loading" && !force) return;
    if (currentState.status === "success" && !force) return;
    if (isInitialLoading && !force) return;

    isInitialLoading = true;
    updateState((prev) => ({ ...prev, status: "loading", errorMessage: undefined }));

    const res = await getCartAction();
    isInitialLoading = false;

    if (res.success) {
      const lines = mergeCartLines(res.data.lines);
      const totals = mergedCartTotals(lines, res.data.totals);
      updateState(() => ({
        status: "success",
        lines,
        totals,
        pending: {},
      }));
    } else {
      updateState((prev) => ({
        ...prev,
        status: "error",
        errorMessage: res.error.message,
      }));
    }
  },

  async add(productId: string, quantity = 1) {
    const key = getCartLineKey(productId);
    // Optimistic item count update if item exists
    updateState((prev) => {
      const existing = prev.lines.find((l) => getCartLineKey(l.productId) === key);
      if (existing) {
        return {
          ...prev,
          pending: { ...prev.pending, [key]: "update" },
        };
      }
      return { ...prev };
    });

    const res = await addToCartAction({ productId, quantity });

    if (res.success) {
      const lines = mergeCartLines(res.data.lines);
      const totals = mergedCartTotals(lines, res.data.totals);
      updateState(() => ({
        status: "success",
        lines,
        totals,
        pending: {},
      }));
    } else {
      updateState((prev) => {
        const nextPending = { ...prev.pending };
        delete nextPending[key];
        return { ...prev, pending: nextPending, errorMessage: res.error.message };
      });
      throw new Error(res.error.message);
    }
  },

  async updateQuantity(productId: string, quantity: number) {
    if (quantity <= 0) {
      return this.remove(productId);
    }

    const key = getCartLineKey(productId);
    updateState((prev) => ({
      ...prev,
      pending: { ...prev.pending, [key]: "update" },
    }));

    const res = await updateCartQuantityAction({ productId, quantity });

    if (res.success) {
      const lines = mergeCartLines(res.data.lines);
      const totals = mergedCartTotals(lines, res.data.totals);
      updateState(() => ({
        status: "success",
        lines,
        totals,
        pending: {},
      }));
    } else {
      updateState((prev) => {
        const nextPending = { ...prev.pending };
        delete nextPending[key];
        return { ...prev, pending: nextPending, errorMessage: res.error.message };
      });
    }
  },

  async remove(productId: string) {
    const key = getCartLineKey(productId);
    updateState((prev) => ({
      ...prev,
      pending: { ...prev.pending, [key]: "remove" },
    }));

    const res = await removeFromCartAction(productId);

    if (res.success) {
      const lines = mergeCartLines(res.data.lines);
      const totals = mergedCartTotals(lines, res.data.totals);
      updateState(() => ({
        status: "success",
        lines,
        totals,
        pending: {},
      }));
    } else {
      updateState((prev) => {
        const nextPending = { ...prev.pending };
        delete nextPending[key];
        return { ...prev, pending: nextPending, errorMessage: res.error.message };
      });
    }
  },

  async clear() {
    updateState((prev) => ({ ...prev, status: "loading" }));
    const res = await clearCartAction();

    if (res.success) {
      const lines = mergeCartLines(res.data.lines);
      const totals = mergedCartTotals(lines, res.data.totals);
      updateState(() => ({
        status: "success",
        lines,
        totals,
        pending: {},
      }));
    } else {
      updateState((prev) => ({
        ...prev,
        status: "error",
        errorMessage: res.error.message,
      }));
    }
  },
};

export function useCartState(): CartState {
  return useSyncExternalStore(
    cartStore.subscribe,
    cartStore.getSnapshot,
    cartStore.getSnapshot
  );
}

export function useCartCount(): number {
  const state = useCartState();
  return state.totals.itemCount;
}

export function cartTotals(
  lines: CartLine[],
  fees: { deliveryFee?: number; serviceCharge?: number } = {},
): CartTotals {
  let subtotal = 0;
  let originalSubtotal = 0;
  let itemCount = 0;

  for (const line of lines) {
    if (line.enabled) {
      const effective = line.effectivePrice ?? (line.salePrice && line.salePrice < line.price ? line.salePrice : line.price);
      const original = line.price;
      subtotal += effective * line.quantity;
      originalSubtotal += original * line.quantity;
      itemCount += line.quantity;
    }
  }

  subtotal = Math.round(subtotal * 100) / 100;
  originalSubtotal = Math.round(originalSubtotal * 100) / 100;
  const discountAmount = Math.max(0, Math.round((originalSubtotal - subtotal) * 100) / 100);
  const discountPercent = originalSubtotal > 0 && discountAmount > 0
    ? Math.round((discountAmount / originalSubtotal) * 100)
    : 0;

  const deliveryFee = calculateDeliveryFee(subtotal, fees.deliveryFee ?? DEFAULT_DELIVERY_FEE);
  const platformFee = calculatePlatformFee(subtotal, fees.serviceCharge ?? DEFAULT_SERVICE_CHARGE);
  const tax = 0;
  const total = Math.round((subtotal + deliveryFee + platformFee + tax) * 100) / 100;

  return {
    subtotal,
    originalSubtotal,
    discountAmount,
    discountPercent,
    deliveryFee,
    platformFee,
    tax,
    total,
    itemCount,
  };
}

import { formatCurrency } from "@/lib/currency";

export function formatPrice(amount: number): string {
  return formatCurrency(amount);
}

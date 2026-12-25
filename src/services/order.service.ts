import {
  createOrderInDb,
  findOrdersByUserId,
  findOrderByIdOrCode,
  findAdminOrdersInDb,
  getAdminOrderStatsInDb,
  findAdminOrderByIdInDb,
  type OrderWithItems,
  type AdminOrderStats,
} from "@/repositories/order.repository";
import {
  EmptyCartError,
} from "@/services/order.errors";
export { EmptyCartError };
import type { OrderStatus as PrismaOrderStatus } from "@/generated/prisma/client";
import { OrderStatus as PrismaOrderStatusEnum } from "@/generated/prisma/enums";
import { findCartByIdentifier } from "@/repositories/cart.repository";
import { addItemToCart, InvalidQuantityError, VariantUnavailableError } from "@/services/cart.service";
import {
  placeOrderSchema,
  getAdminOrdersSchema,
  type PlaceOrderInput,
} from "@/validations/order";
import {
  type Order,
  type OrderStatus,
  type OrderItem,
  type OrderTimelineEvent,
} from "@/lib/orders/types";
import {
  filterOrderableCartItems,
} from "@/lib/orders/eligibility";
import { notifyOrderStatusChange } from "@/services/notification.service";

export class OrderNotFoundError extends Error {
  constructor(idOrCode: string) {
    super(`Order "${idOrCode}" was not found.`);
    this.name = "OrderNotFoundError";
  }
}

const DB_STATUS_TO_DOMAIN: Record<string, OrderStatus> = {
  PLACED: "placed",
  PACKING: "packing",
  CONFIRMED: "confirmed",
  PACKED: "packed",
  VERIFYING: "verifying",
  OUT_FOR_DELIVERY: "out_for_delivery",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  RETURNED: "returned",
  RECEIVED_BY_SELLER: "received_by_seller",
};

export function mapPrismaOrderToDomainOrder(dbOrder: OrderWithItems): Order {
  const status = DB_STATUS_TO_DOMAIN[dbOrder.status] ?? "placed";
  const subtotal = Number(dbOrder.subtotal);
  const deliveryFee = Number(dbOrder.deliveryFee);
  const platformFee = Number(dbOrder.platformFee ?? 20);
  const total = Number(dbOrder.total);

  const items: OrderItem[] = dbOrder.items.map((item) => {
    const price = Number(item.price);
    const originalPrice = item.originalPrice != null ? Number(item.originalPrice) : price;
    return {
      productId: item.productId,
      variantId: item.variantId,
      name: item.name,
      sku: item.sku,
      variantAttributes: item.variantAttributes && typeof item.variantAttributes === "object" && !Array.isArray(item.variantAttributes)
        ? Object.fromEntries(Object.entries(item.variantAttributes).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
        : {},
      price,
      originalPrice,
      quantity: item.verifiedQuantity ?? item.quantity,
      unit: item.unit,
      image: item.imageUrl || item.product?.imageUrl || "🛒",
    };
  });

  const rawOriginalSubtotal = items.reduce(
    (sum, item) => sum + (item.originalPrice && item.originalPrice > item.price ? item.originalPrice : item.price) * item.quantity,
    0
  );
  const originalSubtotal = Math.round(rawOriginalSubtotal * 100) / 100;
  const discountAmount = Math.max(0, Math.round((originalSubtotal - subtotal) * 100) / 100);
  const discountPercent = originalSubtotal > 0 && discountAmount > 0
    ? Math.round((discountAmount / originalSubtotal) * 100)
    : 0;

  const timeline: OrderTimelineEvent[] = dbOrder.events.flatMap((event) => {
    const eventStatus = event.toStatus ? DB_STATUS_TO_DOMAIN[event.toStatus] : undefined;
    return eventStatus ? [{ status: eventStatus, at: event.createdAt.toISOString() }] : [];
  });
  if (!timeline.some((event) => event.status === "placed")) {
    timeline.unshift({ status: "placed", at: dbOrder.createdAt.toISOString() });
  }
  if (status === "cancelled" && !timeline.some((event) => event.status === "cancelled")) {
    timeline.push({ status: "cancelled", at: (dbOrder.cancelledAt || dbOrder.updatedAt).toISOString() });
  }

  return {
    id: dbOrder.id,
    code: dbOrder.code,
    status,
    placedAt: dbOrder.createdAt.toISOString(),
    deliveryDate: dbOrder.deliveryDate.toISOString(),
    deliverySlot: dbOrder.deliverySlot,
    riderId: dbOrder.riderId,
    cancelReason: dbOrder.cancelReason ?? null,
    cancelledAt: dbOrder.cancelledAt ? dbOrder.cancelledAt.toISOString() : null,
    subtotal,
    originalSubtotal,
    discountAmount,
    discountPercent,
    deliveryFee,
    platformFee,
    total,
    address: {
      fullName: dbOrder.fullName,
      phone: dbOrder.phone,
      house: dbOrder.house,
      street: dbOrder.street,
      area: dbOrder.area,
      city: dbOrder.city,
      postal: dbOrder.postal,
      notes: dbOrder.notes ?? null,
    },
    items,
    timeline,
  };
}

export async function placeOrder(
  userId: string,
  input: PlaceOrderInput
): Promise<Order> {
  const parsed = placeOrderSchema.parse(input);

  // Validate cart
  const cart = await findCartByIdentifier({ userId });
  if (!cart || cart.items.length === 0) {
    throw new EmptyCartError();
  }

  if (cart.items.some((item) =>
    item.product.variantsEnabled &&
    !item.variant?.isActive
  )) {
    throw new Error("One or more selected options are no longer available.");
  }

  const validItems = filterOrderableCartItems(cart.items);

  if (validItems.length === 0) {
    throw new EmptyCartError();
  }

  const dbOrder = await createOrderInDb({
    userId,
    cart,
    address: parsed,
  });

  const domainOrder = mapPrismaOrderToDomainOrder(dbOrder);
  try {
    await notifyOrderStatusChange(userId, domainOrder.id, domainOrder.code, "placed");
  } catch (err) {
    console.error("[notifyOrderStatusChange] placeOrder error:", err);
  }
  return domainOrder;
}

export async function getUserOrders(userId: string): Promise<Order[]> {
  const dbOrders = await findOrdersByUserId(userId);
  return dbOrders.map(mapPrismaOrderToDomainOrder);
}

export async function getUserOrderDetail(
  userId: string,
  idOrCode: string
): Promise<Order | null> {
  const dbOrder = await findOrderByIdOrCode(userId, idOrCode);
  if (!dbOrder) return null;
  return mapPrismaOrderToDomainOrder(dbOrder);
}

export async function reorderUserOrder(
  userId: string,
  orderId: string
): Promise<{ success: boolean; itemCount: number }> {
  const order = await findOrderByIdOrCode(userId, orderId);
  if (!order) {
    throw new OrderNotFoundError(orderId);
  }

  let itemCount = 0;
  for (const item of order.items) {
    if (item.product && item.product.enabled && (!item.product.variantsEnabled || item.variantId)) {
      try {
        await addItemToCart({ userId }, {
          productId: item.productId,
          variantId: item.variantId ?? undefined,
          quantity: item.quantity,
        });
        itemCount += item.quantity;
      } catch (error) {
        if (!(error instanceof VariantUnavailableError) && !(error instanceof InvalidQuantityError)) throw error;
      }
    }
  }

  return { success: true, itemCount };
}

export async function getAdminOrders(params: {
  search?: string;
  status?: string;
  deliveryDate?: string;
  page?: number;
  limit?: number;
}): Promise<{
  items: Order[];
  totalItems: number;
  totalPages: number;
}> {
  const parsed = getAdminOrdersSchema.parse(params);

  let dbStatus: PrismaOrderStatus | undefined = undefined;
  if (parsed.status) {
    dbStatus = parsed.status as PrismaOrderStatus;
  }

  const result = await findAdminOrdersInDb({
    search: parsed.search,
    status: dbStatus,
    deliveryDate: parsed.deliveryDate,
    page: parsed.page,
    limit: parsed.limit,
  });

  return {
    items: result.orders.map(mapPrismaOrderToDomainOrder),
    totalItems: result.totalItems,
    totalPages: result.totalPages,
  };
}

export async function getAdminOrderStats(): Promise<AdminOrderStats> {
  return getAdminOrderStatsInDb();
}

export async function getAdminOrderDetail(orderId: string): Promise<Order | null> {
  const dbOrder = await findAdminOrderByIdInDb(orderId);
  if (!dbOrder) return null;
  return mapPrismaOrderToDomainOrder(dbOrder);
}

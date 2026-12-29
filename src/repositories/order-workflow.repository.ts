import prisma from "@/lib/prisma";
import type { Prisma, OrderStatus } from "@/generated/prisma/client";

const orderInclude = {
  events: true,
  items: {
    include: {
      product: {
        include: { brand: true, category: true },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type RiderLineInput = { itemId: string; quantity: number; reason?: string };

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export async function listActiveRiders() {
  return prisma.user.findMany({
    where: { role: "RIDER", banned: false },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

export async function assignOrderToRider(orderId: string, riderId: string, adminId: string) {
  return prisma.$transaction(async (tx) => {
    const rider = await tx.user.findFirst({
      where: { id: riderId, role: "RIDER", banned: false },
      select: { id: true },
    });

    const order = await tx.order.findFirst({
      where: { id: orderId, status: "PACKED" },
      select: { id: true, status: true, riderId: true },
    });
    if (!rider || !order) return false;

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: "PACKED", riderId: order.riderId },
      data: { riderId },
    });
    if (updated.count !== 1) return false;

    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: adminId,
        eventType: "RIDER_ASSIGNED",
        fromStatus: order.status,
        toStatus: order.status,
        reason: "Administrator assigned a rider.",
        details: { riderId },
      },
    });
    return true;
  });
}

export async function listRiderOrders(riderId: string) {
  return prisma.order.findMany({
    where: {
      riderId,
      status: { in: ["PACKED", "VERIFYING", "CONFIRMED", "OUT_FOR_DELIVERY", "RETURNED"] },
    },
    include: {
      ...orderInclude,
      riderSettlement: true,
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function getRiderOrder(orderId: string, riderId: string) {
  return prisma.order.findFirst({
    where: {
      id: orderId,
      riderId,
      status: { in: ["PACKED", "VERIFYING", "CONFIRMED", "OUT_FOR_DELIVERY", "RETURNED"] },
    },
    include: {
      ...orderInclude,
      riderSettlement: true,
    },
  });
}

export async function recordRiderCustomerCall(orderId: string, riderId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, riderId, customerCalledAt: null, status: { in: ["PACKED", "CONFIRMED", "OUT_FOR_DELIVERY"] } },
      select: { status: true },
    });
    if (!order) return false;
    const toStatus = order.status === "PACKED" ? "VERIFYING" : order.status;
    const updated = await tx.order.updateMany({
      where: { id: orderId, riderId, status: order.status, customerCalledAt: null },
      data: { status: toStatus, customerCalledAt: new Date() },
    });
    if (updated.count !== 1) return false;
    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: riderId,
        eventType: "CUSTOMER_CALLED",
        fromStatus: order.status,
        toStatus,
        reason: "Rider called the customer before verifying the packed order.",
      },
    });
    return true;
  });
}

export async function verifyRiderOrderItems(
  orderId: string,
  riderId: string,
  items: RiderLineInput[],
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, riderId, status: "VERIFYING", customerCalledAt: { not: null } },
      include: { items: true },
    });
    if (!order || order.items.length !== items.length) return false;

    const requested = new Map(items.map((item) => [item.itemId, item]));
    if (order.items.some((item) => !requested.has(item.id))) return false;

    let subtotal = 0;
    for (const item of order.items) {
      const line = requested.get(item.id);
      if (!line || line.quantity < 0 || line.quantity > item.quantity) return false;
      if (line.quantity !== item.quantity && !line.reason?.trim()) return false;
      subtotal += Number(item.price) * line.quantity;
    }
    if (items.every((item) => item.quantity === 0)) return false;
    subtotal = roundMoney(subtotal);

    const total = roundMoney(subtotal + Number(order.deliveryFee) + Number(order.platformFee));
    const updated = await tx.order.updateMany({
      where: { id: orderId, riderId, status: "VERIFYING" },
      data: { status: "CONFIRMED", subtotal, total },
    });
    if (updated.count !== 1) return false;

    for (const item of order.items) {
      const line = requested.get(item.id)!;
      await tx.orderItem.update({
        where: { id: item.id },
        data: { verifiedQuantity: line.quantity },
      });
    }

    const changedItems = order.items.flatMap((item) => {
      const line = requested.get(item.id)!;
      return line.quantity === item.quantity
        ? []
        : [{ itemId: item.id, from: item.quantity, to: line.quantity, reason: line.reason!.trim() }];
    });
    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: riderId,
        eventType: "ORDER_ITEMS_VERIFIED",
        fromStatus: "VERIFYING",
        toStatus: "CONFIRMED",
        reason: changedItems.length
          ? "Rider verified the items with customer-approved quantity changes."
          : "Rider verified all packed items with the customer.",
        details: { changedItems },
      },
    });
    return true;
  });
}

export async function cancelRiderOrder(orderId: string, riderId: string, reason: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        riderId,
        customerCalledAt: { not: null },
        status: { in: ["VERIFYING", "CONFIRMED"] },
      },
      include: { items: { select: { variantId: true, quantity: true, verifiedQuantity: true } } },
    });
    if (!order) return false;

    const updated = await tx.order.updateMany({
      where: { id: orderId, riderId, status: order.status, customerCalledAt: { not: null } },
      data: { status: "CANCELLED", cancelReason: reason, cancelledAt: new Date() },
    });
    if (updated.count !== 1) return false;

    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: riderId,
        eventType: "ORDER_CANCELLED_BY_RIDER",
        fromStatus: order.status,
        toStatus: "CANCELLED",
        reason,
      },
    });
    return true;
  });
}

export async function dispatchRiderOrder(orderId: string, riderId: string) {
  return transitionRiderOrder(orderId, riderId, "CONFIRMED", "OUT_FOR_DELIVERY", "Rider started delivery.");
}

async function transitionRiderOrder(
  orderId: string,
  riderId: string,
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  reason: string,
) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: orderId, riderId, status: fromStatus, customerCalledAt: { not: null } },
      data: { status: toStatus },
    });
    if (updated.count !== 1) return false;
    await tx.orderEvent.create({
      data: { orderId, actorId: riderId, eventType: "RIDER_STATUS_CHANGE", fromStatus, toStatus, reason },
    });
    return true;
  });
}

export async function deliverRiderOrder(orderId: string, riderId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, riderId, status: "OUT_FOR_DELIVERY", customerCalledAt: { not: null } },
      include: { items: true, riderSettlement: true },
    });
    if (!order || order.riderSettlement) return false;

    const updated = await tx.order.updateMany({
      where: { id: orderId, riderId, status: "OUT_FOR_DELIVERY" },
      data: { status: "DELIVERED" },
    });
    if (updated.count !== 1) return false;

    let sellerDueCents = 0;
    let profitCents = 0;
    for (const item of order.items) {
      const kept = item.verifiedQuantity ?? item.quantity;
      if (kept > 0 && item.purchasePrice === null) {
        throw new Error(`Missing purchase price for order item ${item.id}.`);
      }
      const saleCents = Math.round(Number(item.price) * 100);
      const purchaseCents = Math.round(Number(item.purchasePrice ?? 0) * 100);
      sellerDueCents += purchaseCents * kept;
      profitCents += (saleCents - purchaseCents) * kept;
      await tx.orderItem.update({ where: { id: item.id }, data: { keptQuantity: kept } });
    }
    const sellerProfitCents = Math.floor(profitCents / 2);
    const sellerDue = (sellerDueCents + sellerProfitCents) / 100;
    const adminDue = (profitCents - sellerProfitCents) / 100 + Number(order.platformFee);
    const cashCollected = Number(order.total);

    await tx.riderSettlement.create({
      data: {
        orderId,
        riderId,
        cashCollected,
        deliveryFeeKept: order.deliveryFee,
        sellerDue,
        adminDue,
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: riderId,
        eventType: "ORDER_DELIVERED",
        fromStatus: "OUT_FOR_DELIVERY",
        toStatus: "DELIVERED",
        reason: "Rider delivered the order and collected cash on delivery.",
      },
    });
    return true;
  });
}

export async function returnRiderOrder(
  orderId: string,
  riderId: string,
  items: RiderLineInput[],
  reason: string,
) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, riderId, status: "OUT_FOR_DELIVERY", customerCalledAt: { not: null } },
      include: { items: true },
    });
    if (!order || order.items.length !== items.length) return false;
    const requested = new Map(items.map((item) => [item.itemId, item]));
    if (order.items.some((item) => !requested.has(item.id))) return false;

    for (const item of order.items) {
      const line = requested.get(item.id)!;
      const verified = item.verifiedQuantity ?? item.quantity;
      if (line.quantity < 0 || line.quantity > verified) return false;
      if (line.quantity !== verified && !line.reason?.trim()) return false;
    }

    const updated = await tx.order.updateMany({
      where: { id: orderId, riderId, status: "OUT_FOR_DELIVERY" },
      data: { status: "RETURNED" },
    });
    if (updated.count !== 1) return false;
    for (const item of order.items) {
      await tx.orderItem.update({
        where: { id: item.id },
        data: { keptQuantity: requested.get(item.id)!.quantity },
      });
    }
    let sellerDueCents = 0;
    let profitCents = 0;
    let cashCollectedCents = 0;
    for (const item of order.items) {
      const kept = requested.get(item.id)!.quantity;
      const saleCents = Math.round(Number(item.price) * 100);
      const purchaseKnown = kept > 0 && item.purchasePrice !== null;
      const purchaseCents = purchaseKnown ? Math.round(Number(item.purchasePrice) * 100) : 0;
      cashCollectedCents += saleCents * kept;
      sellerDueCents += purchaseCents * kept;
      if (purchaseKnown) profitCents += (saleCents - purchaseCents) * kept;
    }
    const sellerProfitCents = Math.floor(profitCents / 2);
    await tx.riderSettlement.create({
      data: {
        orderId,
        riderId,
        cashCollected: cashCollectedCents / 100,
        deliveryFeeKept: 0,
        sellerDue: (sellerDueCents + sellerProfitCents) / 100,
        adminDue: (profitCents - sellerProfitCents) / 100,
      },
    });
    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: riderId,
        eventType: "ORDER_RETURNED",
        fromStatus: "OUT_FOR_DELIVERY",
        toStatus: "RETURNED",
        reason,
        details: {
          keptItems: items.filter((item) => item.quantity > 0).map((item) => ({
            itemId: item.itemId,
            keptQuantity: item.quantity,
          })),
        },
      },
    });
    return true;
  });
}

export async function sellerReceiveReturnedOrder(orderId: string, sellerId: string) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, status: "RETURNED" },
      include: { items: { select: { id: true, variantId: true, quantity: true, verifiedQuantity: true, keptQuantity: true } } },
    });
    if (!order) return false;
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: "RETURNED" },
      data: { status: "RECEIVED_BY_SELLER" },
    });
    if (updated.count !== 1) return false;
    await tx.orderEvent.create({
      data: {
        orderId,
        actorId: sellerId,
        eventType: "SELLER_RECEIVED_RETURN",
        fromStatus: "RETURNED",
        toStatus: "RECEIVED_BY_SELLER",
        reason: "Seller confirmed receipt of the returned items.",
      },
    });
    return true;
  });
}

export async function listSellerSettlementOrders() {
  return prisma.riderSettlement.findMany({
    where: { sellerReceivedAt: null },
    include: { order: { select: { id: true, code: true, createdAt: true } }, rider: { select: { name: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function listSellerReturnedOrders() {
  return prisma.order.findMany({
    where: { status: "RETURNED" },
    include: { items: { select: { id: true, name: true, quantity: true, verifiedQuantity: true, keptQuantity: true, unit: true } } },
    orderBy: { updatedAt: "asc" },
  });
}

export async function confirmSellerSettlementReceipt(orderId: string, sellerId: string) {
  const result = await prisma.riderSettlement.updateMany({
    where: { orderId, sellerReceivedAt: null, order: { status: "DELIVERED" } },
    data: { sellerReceivedAt: new Date() },
  });
  if (result.count === 1) {
    await prisma.orderEvent.create({
      data: {
        orderId,
        actorId: sellerId,
        eventType: "SELLER_SETTLEMENT_RECEIVED",
        toStatus: "DELIVERED",
        reason: "Seller confirmed receipt of the cash settlement.",
      },
    });
  }
  return result.count === 1;
}

export async function listAdminSettlementOrders() {
  return prisma.riderSettlement.findMany({
    where: { adminReceivedAt: null },
    include: {
      order: { select: { id: true, code: true, createdAt: true } },
      rider: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function confirmAdminSettlementReceipt(orderId: string, adminId: string) {
  const result = await prisma.riderSettlement.updateMany({
    where: { orderId, adminReceivedAt: null, order: { status: "DELIVERED" } },
    data: { adminReceivedAt: new Date() },
  });
  if (result.count === 1) {
    await prisma.orderEvent.create({
      data: {
        orderId,
        actorId: adminId,
        eventType: "ADMIN_SETTLEMENT_RECEIVED",
        toStatus: "DELIVERED",
        reason: "Administrator confirmed receipt of the cash settlement.",
      },
    });
  }
  return result.count === 1;
}

import prisma from "@/lib/prisma";
import { EmptyCartError } from "@/services/order.errors";
import {
  filterOrderableCartItems,
} from "@/lib/orders/eligibility";
import type { Prisma, OrderStatus } from "@/generated/prisma/client";
import type { CartWithItems } from "@/repositories/cart.repository";
import type { PlaceOrderInput } from "@/validations/order";

export type OrderWithItems = Prisma.OrderGetPayload<{
  include: {
    events: true;
    items: {
      include: {
        product: {
          include: {
            brand: true;
            category: true;
          };
        };
      };
    };
  };
}>;

function generateOrderCode(): string {
  const random = Math.floor(100000 + Math.random() * 900000);
  return `ORD-${random}`;
}

export async function createOrderInDb(params: {
  userId: string;
  cart: CartWithItems;
  address: PlaceOrderInput;
}): Promise<OrderWithItems> {
  const { userId, cart, address } = params;

  // Retry the whole transaction if we hit a unique constraint collision on `code` (P2002)
  let attempts = 0;
  while (true) {
    try {
      return await prisma.$transaction(async (tx) => {
        const code = generateOrderCode();
        const txCart = await tx.cart.findUnique({
          where: { id: cart.id },
          include: {
            items: {
              include: {
                variant: true,
                product: {
                  include: {
                    brand: true,
                    category: true,
                  },
                },
              },
            },
          },
        });

        const txItems = txCart?.items ?? [];
        const invalidVariant = txItems.find((item) =>
          item.product.variantsEnabled &&
          !item.variant?.isActive
        );
        if (invalidVariant) {
          throw new Error("One or more selected options are no longer available.");
        }
        const validItems = filterOrderableCartItems(txItems);

        if (validItems.length === 0) {
          throw new EmptyCartError();
        }

        const settings = await tx.appSettings.findUnique({ where: { id: "default" } });
        if (!settings) throw new Error("Default app settings are missing.");

        const rawSubtotal = validItems.reduce((sum, item) => {
          const priceNum = Number(item.variant?.price ?? item.product.price);
          const salePriceNum = item.variant?.salePrice !== null && item.variant?.salePrice !== undefined
            ? Number(item.variant.salePrice)
            : item.variant ? null : item.product.salePrice !== null ? Number(item.product.salePrice) : null;
          const effectivePrice = salePriceNum !== null && salePriceNum > 0 && salePriceNum < priceNum ? salePriceNum : priceNum;
          return sum + effectivePrice * item.quantity;
        }, 0);
        const subtotal = Math.round(rawSubtotal * 100) / 100;
        const deliveryFee = subtotal > 0 ? Number(settings.deliveryFee) : 0;
        const platformFee = subtotal > 0 ? Number(settings.serviceCharge) : 0;
        const total = Math.round((subtotal + deliveryFee + platformFee) * 100) / 100;
        const itemIds = validItems.map((item) => item.id);
        const storeIds = new Set(validItems.map((item) => item.product.storeId));
        if (storeIds.size !== 1) {
          throw new Error("Cart items must belong to a single store.");
        }
        const orderStoreId = storeIds.values().next().value;
        const placedAt = new Date();
        const deliveryDate = new Date(placedAt.getTime() + settings.deliveryTargetMinutes * 60_000);
        const order = await tx.order.create({
          data: {
            code,
            userId,
            storeId: orderStoreId,
            status: "PLACED",
            subtotal,
            deliveryFee,
            platformFee,
            total,
            createdAt: placedAt,
            deliveryDate,
            deliverySlot: `Within ${settings.deliveryTargetMinutes} minutes`,
            fullName: address.fullName,
            phone: address.phone,
            house: address.house,
            street: address.street,
            area: address.area,
            city: address.city,
            postal: address.postal,
            notes: address.notes ?? null,
            events: {
              create: {
                actorId: userId,
                eventType: "ORDER_PLACED",
                toStatus: "PLACED",
                reason: "Customer placed order.",
              },
            },
            items: {
              create: validItems.map((item) => {
                const originalPriceNum = Number(item.variant?.price ?? item.product.price);
                const salePriceNum = item.variant?.salePrice !== null && item.variant?.salePrice !== undefined
                  ? Number(item.variant.salePrice)
                  : item.variant ? null : item.product.salePrice !== null ? Number(item.product.salePrice) : null;
                const effectivePrice = salePriceNum !== null && salePriceNum > 0 && salePriceNum < originalPriceNum ? salePriceNum : originalPriceNum;
                const categoryName = item.product.category?.name;
                const attributes = item.variant?.attributes && typeof item.variant.attributes === "object" && !Array.isArray(item.variant.attributes)
                  ? Object.fromEntries(Object.entries(item.variant.attributes).filter((entry): entry is [string, string] => typeof entry[1] === "string"))
                  : {};
                const attributesLabel = Object.entries(attributes).map(([key, value]) => `${key}: ${value}`).join(" · ");
                const unit = attributesLabel || (categoryName ? `1 ${categoryName.toLowerCase()}` : "1 pack");
                return {
                  productId: item.productId,
                  ...(item.variantId ? { variantId: item.variantId } : {}),
                  name: item.product.name,
                  sku: item.variant?.sku ?? null,
                  variantAttributes: item.variant ? attributes : undefined,
                  price: effectivePrice,
                  originalPrice: originalPriceNum,
                  purchasePrice: item.variant?.purchasePrice ?? item.product.purchasePrice,
                  quantity: item.quantity,
                  verifiedQuantity: null,
                  keptQuantity: 0,
                  unit,
                  imageUrl: item.variant?.imageUrl ?? item.product.imageUrl ?? null,
                };
              }),
            },
          },
          include: {
            events: true,
            items: {
              include: {
                product: {
                  include: {
                    brand: true,
                    category: true,
                  },
                },
              },
            },
          },
        });

        await tx.cartItem.deleteMany({
          where: { id: { in: itemIds }, cartId: cart.id },
        });

        return order;
      });
    } catch (err: any) {
      // Detect Prisma unique constraint on code and retry a few times
      const isP2002 = err && (err.code === "P2002" || err.code === "UniqueConstraintViolation");
      const targetIncludesCode = err?.meta?.target && Array.isArray(err.meta.target) && err.meta.target.includes("code");
      attempts++;
      if (isP2002 && targetIncludesCode && attempts < 5) {
        // try again with a fresh code
        continue;
      }
      throw err;
    }
  }
}

export async function findOrdersByUserId(userId: string): Promise<OrderWithItems[]> {
  return prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      events: true,
      items: {
        include: {
          product: {
            include: {
              brand: true,
              category: true,
            },
          },
        },
      },
    },
  });
}

export async function findOrderByIdOrCode(
  userId: string,
  idOrCode: string
): Promise<OrderWithItems | null> {
  return prisma.order.findFirst({
    where: {
      userId,
      OR: [{ id: idOrCode }, { code: idOrCode }],
    },
    include: {
      events: true,
      items: {
        include: {
          product: {
            include: {
              brand: true,
              category: true,
            },
          },
        },
      },
    },
  });
}

export type FindAdminOrdersParams = {
  search?: string;
  status?: OrderStatus;
  deliveryDate?: string;
  page?: number;
  limit?: number;
};

export async function findAdminOrdersInDb(params: FindAdminOrdersParams): Promise<{
  orders: OrderWithItems[];
  totalItems: number;
  totalPages: number;
}> {
  const { search, status, deliveryDate, page = 1, limit = 10 } = params;
  // Clamp pagination values to safe bounds
  const safePage = Math.max(1, Math.floor(page || 1));
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit || 10)));

  const where: Prisma.OrderWhereInput = {};

  if (status) {
    where.status = status;
  }

  if (deliveryDate) {
    // Parse YYYY-MM-DD into local calendar day boundaries to avoid UTC parsing pitfalls
    const parts = deliveryDate.split("-").map((p) => Number(p));
    if (parts.length === 3) {
      const [y, m, d] = parts;
      const startDate = new Date(y, m - 1, d, 0, 0, 0, 0);
      const endDate = new Date(y, m - 1, d, 23, 59, 59, 999);
      where.deliveryDate = {
        gte: startDate,
        lte: endDate,
      };
    }
  }

  if (search && search.trim()) {
    const term = search.trim();
    where.OR = [
      { code: { contains: term, mode: "insensitive" } },
      { fullName: { contains: term, mode: "insensitive" } },
      { phone: { contains: term, mode: "insensitive" } },
      { city: { contains: term, mode: "insensitive" } },
      { area: { contains: term, mode: "insensitive" } },
      { items: { some: { name: { contains: term, mode: "insensitive" } } } },
    ];
  }

  const totalItems = await prisma.order.count({ where });
  const totalPages = Math.ceil(totalItems / safeLimit) || 1;
  const skip = (safePage - 1) * safeLimit;

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip,
    take: safeLimit,
    include: {
      events: true,
      items: {
        include: {
          product: {
            include: {
              brand: true,
              category: true,
            },
          },
        },
      },
    },
  });

  return { orders, totalItems, totalPages };
}

export type AdminOrderStats = {
  totalOrders: number;
  placedCount: number;
  confirmedCount: number;
  packedCount: number;
  outForDeliveryCount: number;
  deliveredCount: number;
  cancelledCount: number;
  todayOrdersCount: number;
  totalRevenue: number;
};

export async function getAdminOrderStatsInDb(): Promise<AdminOrderStats> {
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [
    totalOrders,
    placedCount,
    confirmedCount,
    packedCount,
    outForDeliveryCount,
    deliveredCount,
    cancelledCount,
    todayOrdersCount,
    revenueAgg,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: "PLACED" } }),
    prisma.order.count({ where: { status: "CONFIRMED" } }),
    prisma.order.count({ where: { status: "PACKED" } }),
    prisma.order.count({ where: { status: "OUT_FOR_DELIVERY" } }),
    prisma.order.count({ where: { status: "DELIVERED" } }),
    prisma.order.count({ where: { status: "CANCELLED" } }),
    prisma.order.count({ where: { createdAt: { gte: todayStart } } }),
    prisma.order.aggregate({
      _sum: { total: true },
      where: { status: { not: "CANCELLED" } },
    }),
  ]);

  const totalRevenue = Number(revenueAgg._sum.total ?? 0);

  return {
    totalOrders,
    placedCount,
    confirmedCount,
    packedCount,
    outForDeliveryCount,
    deliveredCount,
    cancelledCount,
    todayOrdersCount,
    totalRevenue,
  };
}

export async function findAdminOrderByIdInDb(orderId: string): Promise<OrderWithItems | null> {
  return prisma.order.findUnique({
    where: { id: orderId },
    include: {
      events: true,
      items: {
        include: {
          product: {
            include: {
              brand: true,
              category: true,
            },
          },
        },
      },
    },
  });
}

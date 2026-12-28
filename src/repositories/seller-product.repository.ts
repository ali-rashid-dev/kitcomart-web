import prisma from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { SellerProductPayload } from "@/validations/seller-product";
import { getVariantAttributesKey } from "@/repositories/product.repository";

const productRelations = {
  brand: true,
  category: true,
  variants: { orderBy: { createdAt: "asc" as const } },
};

export async function findSellerAccount(sellerId: string) {
  return prisma.user.findUnique({
    where: { id: sellerId },
    select: { id: true, role: true, banned: true },
  });
}

export async function listSellerPackingOrders() {
  return prisma.order.findMany({
    where: { status: { in: ["PLACED", "PACKING"] } },
    select: {
      id: true,
      code: true,
      status: true,
      createdAt: true,
      items: { select: { id: true, name: true, quantity: true, unit: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function advanceSellerOrderPacking(orderId: string, sellerId: string, expectedStatus: "PLACED" | "PACKING") {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, status: expectedStatus },
      select: { id: true, status: true },
    });
    if (!order) return false;

    const toStatus = order.status === "PLACED" ? "PACKING" : "PACKED";
    const result = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: toStatus },
    });
    if (result.count !== 1) return false;

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        actorId: sellerId,
        eventType: "SELLER_PACKING_STATUS",
        fromStatus: order.status,
        toStatus,
        reason: toStatus === "PACKING" ? "Seller started packing the order." : "Seller finished packing the order.",
      },
    });
    return true;
  });
}

export async function listSellerProducts() {
  return prisma.product.findMany({
    where: { deletedAt: null },
    include: {
      ...productRelations,
      submissions: {
        where: { status: "PENDING", deletedAt: null },
        orderBy: { submittedAt: "desc" },
        take: 1,
        select: { id: true, status: true, submittedAt: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function listSellerSubmissions(sellerId: string) {
  return prisma.productSubmission.findMany({
    where: { sellerId, deletedAt: null },
    orderBy: { submittedAt: "desc" },
    select: {
      id: true,
      slug: true,
      status: true,
      rejectionReason: true,
      submittedAt: true,
      product: { select: { id: true, name: true } },
    },
  });
}

export async function findSellerProduct(productId: string) {
  return prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    include: productRelations,
  });
}

export async function listReferencedSellerImageUrls() {
  const [products, submissions] = await Promise.all([
    prisma.product.findMany({
      where: { deletedAt: null },
      select: { imageUrl: true, variants: { select: { imageUrl: true } } },
    }),
    prisma.productSubmission.findMany({
      where: { status: "PENDING", deletedAt: null },
      select: { payload: true },
    }),
  ]);

  const urls = products.flatMap((product) => [
    product.imageUrl,
    ...product.variants.map((variant) => variant.imageUrl),
  ]);

  for (const submission of submissions) {
    if (!submission.payload || typeof submission.payload !== "object" || Array.isArray(submission.payload)) continue;
    const payload = submission.payload as { imageUrl?: unknown; variants?: unknown };
    if (typeof payload.imageUrl === "string") urls.push(payload.imageUrl);
    if (Array.isArray(payload.variants)) {
      for (const variant of payload.variants) {
        if (variant && typeof variant === "object" && "imageUrl" in variant && typeof variant.imageUrl === "string") {
          urls.push(variant.imageUrl);
        }
      }
    }
  }

  return urls.filter((url): url is string => typeof url === "string");
}

export async function findPendingSubmissionBySlug(slug: string, excludeId?: string) {
  return prisma.productSubmission.findFirst({
    where: {
      slug: { equals: slug, mode: "insensitive" },
      status: "PENDING",
      deletedAt: null,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true },
  });
}

export async function findProductBySlug(slug: string, excludeId?: string) {
  return prisma.product.findFirst({
    where: {
      slug: { equals: slug, mode: "insensitive" },
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
    select: { id: true },
  });
}

export async function createNewProductSubmission(data: {
  sellerId: string;
  slug: string;
  payload: Prisma.InputJsonValue;
}) {
  return prisma.productSubmission.create({
    data: {
      sellerId: data.sellerId,
      slug: data.slug,
      payload: data.payload,
    },
    select: { id: true, status: true, submittedAt: true },
  });
}

export async function createProductEditSubmission(data: {
  productId: string;
  sellerId: string;
  slug: string;
  payload: Prisma.InputJsonValue;
}) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: {
        id: data.productId,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!product) return null;

    const pending = await tx.productSubmission.findFirst({
      where: { productId: data.productId, status: "PENDING", deletedAt: null },
      select: { id: true },
    });
    if (pending) {
      throw new Error("PRODUCT_SUBMISSION_PENDING");
    }

    return tx.productSubmission.create({
      data: {
        productId: data.productId,
        sellerId: data.sellerId,
        slug: data.slug,
        payload: data.payload,
      },
      select: { id: true, status: true, submittedAt: true },
    });
  });
}

export async function setSellerProductStock(data: {
  productId: string;
  enabled: boolean;
  variantId?: string;
}) {
  const product = await prisma.product.findFirst({
    where: {
      id: data.productId,
      deletedAt: null,
    },
    select: { id: true },
  });
  if (!product) return false;

  if (data.variantId) {
    const result = await prisma.productVariant.updateMany({
      where: { id: data.variantId, productId: product.id },
      data: { isActive: data.enabled },
    });
    return result.count === 1;
  }

  const result = await prisma.product.updateMany({
    where: { id: product.id, deletedAt: null },
    data: { enabled: data.enabled },
  });
  return result.count === 1;
}

export async function softDeleteSellerProduct(data: {
  productId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.updateMany({
      where: {
        id: data.productId,
        deletedAt: null,
      },
      data: { deletedAt: new Date(), enabled: false },
    });
    if (product.count !== 1) return false;

    await tx.productSubmission.updateMany({
      where: {
        productId: data.productId,
        status: "PENDING",
        deletedAt: null,
      },
      data: { deletedAt: new Date() },
    });
    return true;
  });
}

export async function softDeleteNewSubmission(submissionId: string, sellerId: string) {
  const result = await prisma.productSubmission.updateMany({
    where: {
      id: submissionId,
      sellerId,
      productId: null,
      status: "PENDING",
      deletedAt: null,
    },
    data: { deletedAt: new Date() },
  });
  return result.count === 1;
}

export async function listPendingProductSubmissions() {
  return prisma.productSubmission.findMany({
    where: { status: "PENDING", deletedAt: null },
    include: {
      seller: { select: { id: true, name: true, email: true } },
      product: { select: { id: true, name: true, slug: true, deletedAt: true } },
    },
    orderBy: { submittedAt: "asc" },
  });
}

export async function approveProductSubmission(data: {
  submissionId: string;
  adminId: string;
  payload: SellerProductPayload;
  slug: string;
}) {
  return prisma.$transaction(async (tx) => {
    const submission = await tx.productSubmission.findFirst({
      where: { id: data.submissionId, status: "PENDING", deletedAt: null },
      select: { id: true, productId: true, sellerId: true },
    });
    if (!submission) return null;

    const seller = await tx.user.findFirst({
      where: {
        id: submission.sellerId,
        role: "SELLER",
        banned: false,
      },
      select: { id: true },
    });
    if (!seller) return null;

    const claimed = await tx.productSubmission.updateMany({
      where: { id: submission.id, status: "PENDING", deletedAt: null },
      data: { status: "APPROVED" },
    });
    if (claimed.count !== 1) return null;

    const productData = {
      name: data.payload.name,
      slug: data.slug,
      description: data.payload.description,
      price: data.payload.mrp,
      salePrice: data.payload.salePrice < data.payload.mrp
        ? data.payload.salePrice
        : null,
      purchasePrice: data.payload.purchasePrice,
      imageUrl: data.payload.imageUrl,
      enabled: data.payload.enabled,
      isPublished: true,
      deletedAt: null,
      variantsEnabled: data.payload.variantsEnabled,
      brandId: data.payload.brandId,
      categoryId: data.payload.categoryId,
    };

    const product = submission.productId
      ? await tx.product.findFirst({
          where: {
            id: submission.productId,
            deletedAt: null,
          },
          select: {
            id: true,
            imageUrl: true,
            variants: { select: { imageUrl: true } },
          },
        })
      : null;
    if (submission.productId && !product) return null;
    const obsoleteImageUrls = [
      product?.imageUrl,
      ...(product?.variants.map((variant) => variant.imageUrl) ?? []),
    ];

    const publishedProduct = product
      ? await tx.product.update({
          where: { id: product.id },
          data: productData,
          select: { id: true },
        })
      : await tx.product.create({
          data: {
            ...productData,
            sellerId: submission.sellerId,
          },
          select: { id: true },
        });

    if (data.payload.variantsEnabled) {
      const submittedIds = data.payload.variants.flatMap((variant) => variant.id ? [variant.id] : []);
      const existingVariants = await tx.productVariant.findMany({
        where: { productId: publishedProduct.id },
        select: { id: true },
      });
      if (submittedIds.some((id) => !existingVariants.some((variant) => variant.id === id))) return null;
      await tx.productVariant.deleteMany({
        where: { productId: publishedProduct.id, id: { notIn: submittedIds } },
      });
      for (const variant of existingVariants.filter((candidate) => submittedIds.includes(candidate.id))) {
        await tx.productVariant.update({
          where: { id: variant.id },
          data: { sku: `__approval_${variant.id}_${Date.now()}`, attributesKey: `__approval_${variant.id}_${Date.now()}` },
        });
      }
      for (const variant of data.payload.variants) {
        const data = {
          sku: variant.sku,
          attributes: variant.attributes,
          attributesKey: getVariantAttributesKey(variant.attributes),
          price: variant.mrp,
          salePrice: variant.salePrice < variant.mrp ? variant.salePrice : null,
          purchasePrice: variant.purchasePrice,
          imageUrl: variant.imageUrl,
          isActive: variant.isActive,
        };
        if (variant.id) {
          await tx.productVariant.update({ where: { id: variant.id }, data });
        } else {
          await tx.productVariant.create({ data: { productId: publishedProduct.id, ...data } });
        }
      }
    } else {
      await tx.productVariant.deleteMany({ where: { productId: publishedProduct.id } });
    }

    const approved = await tx.productSubmission.updateMany({
      where: { id: submission.id, status: "APPROVED", deletedAt: null },
      data: {
        productId: publishedProduct.id,
        rejectionReason: null,
        reviewedAt: new Date(),
        reviewedById: data.adminId,
      },
    });
    if (approved.count !== 1) {
      throw new Error("PRODUCT_SUBMISSION_NO_LONGER_ELIGIBLE");
    }

    return { productId: publishedProduct.id, obsoleteImageUrls };
  });
}

export async function rejectProductSubmission(data: {
  submissionId: string;
  adminId: string;
  reason: string;
}) {
  const result = await prisma.productSubmission.updateMany({
    where: { id: data.submissionId, status: "PENDING", deletedAt: null },
    data: {
      status: "REJECTED",
      rejectionReason: data.reason,
      reviewedAt: new Date(),
      reviewedById: data.adminId,
    },
  });
  return result.count === 1;
}

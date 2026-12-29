import { Prisma } from "@/generated/prisma/client";
import {
  confirmSellerSettlementReceipt,
  listSellerReturnedOrders,
  listSellerSettlementOrders,
  sellerReceiveReturnedOrder,
} from "@/repositories/order-workflow.repository";
import {
  approveProductSubmission,
  advanceSellerOrderPacking,
  createNewProductSubmission,
  createProductEditSubmission,
  createSellerProduct,
  updateSellerProduct,
  findPendingSubmissionBySlug,
  findPendingProductSubmission,
  findProductBySlug,
  findSellerAccount,
  findSellerProduct,
  listPendingProductSubmissions,
  listSellerSubmissions,
  listSellerProducts,
  listSellerPackingOrders,
  listReferencedSellerImageUrls,
  rejectProductSubmission,
  setSellerProductStock,
  softDeleteNewSubmission,
  softDeleteSellerProduct,
} from "@/repositories/seller-product.repository";
import { sellerProductPayloadSchema, sellerProductSubmissionSchema, type SellerProductPayload } from "@/validations/seller-product";
import { slugify } from "@/validations/product";
import { deleteUploadThingFiles, getUnreferencedUploadThingFiles } from "@/lib/uploadthing-server";
import { getAppSettings } from "@/repositories/app-settings.repository";

export class SellerProductServiceError extends Error {
  constructor(
    public readonly code: "SELLER_PROFILE_INVALID" | "PRODUCT_NOT_FOUND" | "ORDER_NOT_FOUND" | "SUBMISSION_PENDING" | "SLUG_CONFLICT" | "SUBMISSION_NOT_FOUND" | "PAYLOAD_INVALID",
    message: string,
  ) {
    super(message);
    this.name = "SellerProductServiceError";
  }
}

async function requireSellerAccount(sellerId: string): Promise<void> {
  const seller = await findSellerAccount(sellerId);
  if (!seller || seller.role !== "SELLER" || seller.banned) {
    throw new SellerProductServiceError("SELLER_PROFILE_INVALID", "Your seller account is not eligible.");
  }
}

function payloadFromInput(input: unknown): { payload: SellerProductPayload; slug: string } {
  const parsed = sellerProductSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    throw new SellerProductServiceError("PAYLOAD_INVALID", "Please correct the product details and try again.");
  }
  const product = parsed.data;
  const slug = product.slug || slugify(product.name);
  const optionalText = (value: string | null | undefined) => value?.trim() || null;
  const payload = sellerProductPayloadSchema.parse({
    name: product.name,
    slug,
    description: optionalText(product.description),
    imageUrl: optionalText(product.imageUrl),
    categoryId: optionalText(product.categoryId),
    brandId: optionalText(product.brandId),
    enabled: product.enabled,
    purchasePrice: product.purchasePrice,
    salePrice: product.salePrice,
    mrp: product.mrp,
  });
  return { payload, slug };
}

function isUniqueConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function getSellerDashboard(sellerId: string) {
  await requireSellerAccount(sellerId);
  const [products, submissions, orders, returnOrders, settlements] = await Promise.all([
    listSellerProducts(),
    listSellerSubmissions(sellerId),
    listSellerPackingOrders(),
    listSellerReturnedOrders(),
    listSellerSettlementOrders(),
  ]);
  const packingOrders = orders.map((order) => {
    if (order.status !== "PLACED" && order.status !== "PACKING") {
      throw new Error(`Unexpected seller packing order status: ${order.status}`);
    }
    return { ...order, status: order.status };
  });
  return { products, submissions, orders: packingOrders, returnOrders, settlements };
}

export async function advanceSellerPacking(orderId: string, sellerId: string, expectedStatus: "PLACED" | "PACKING") {
  await requireSellerAccount(sellerId);
  if (!(await advanceSellerOrderPacking(orderId, sellerId, expectedStatus))) {
    throw new SellerProductServiceError("ORDER_NOT_FOUND", "Order is not available for packing.");
  }
}

export async function confirmSellerReturnedOrder(orderId: string, sellerId: string) {
  await requireSellerAccount(sellerId);
  if (!(await sellerReceiveReturnedOrder(orderId, sellerId))) {
    throw new SellerProductServiceError("ORDER_NOT_FOUND", "Returned order is not waiting for seller receipt.");
  }
}

export async function confirmSellerSettlement(orderId: string, sellerId: string) {
  await requireSellerAccount(sellerId);
  if (!(await confirmSellerSettlementReceipt(orderId, sellerId))) {
    throw new SellerProductServiceError("ORDER_NOT_FOUND", "Seller settlement is not awaiting receipt.");
  }
}

export async function getSellerProductForEdit(productId: string, sellerId: string) {
  await requireSellerAccount(sellerId);
  const product = await findSellerProduct(productId);
  if (!product) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
  return product;
}

export async function submitSellerProduct(input: unknown, sellerId: string) {
  await requireSellerAccount(sellerId);
  const { payload, slug } = payloadFromInput(input);
  if (await findProductBySlug(slug) || await findPendingSubmissionBySlug(slug)) {
    throw new SellerProductServiceError("SLUG_CONFLICT", "A product with this name or URL already exists.");
  }
  const settings = await getAppSettings();
  if (settings && !settings.productReviewRequired) {
    try {
      const product = await createSellerProduct({ sellerId, payload });
      return { id: product.id };
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new SellerProductServiceError("SLUG_CONFLICT", "A product with this name or URL already exists.");
      }
      throw error;
    }
  }
  try {
    return await createNewProductSubmission({
      sellerId,
      slug,
      payload,
    });
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new SellerProductServiceError("SLUG_CONFLICT", "A product with this name or URL already exists.");
    }
    throw error;
  }
}

export async function submitSellerProductEdit(productId: string, input: unknown, sellerId: string) {
  await requireSellerAccount(sellerId);
  const product = await findSellerProduct(productId);
  if (!product) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
  const { payload, slug } = payloadFromInput(input);
  if (await findProductBySlug(slug, productId) || await findPendingSubmissionBySlug(slug)) {
    throw new SellerProductServiceError("SLUG_CONFLICT", "A product with this name or URL already exists.");
  }
  const settings = await getAppSettings();
  if (settings && !settings.productReviewRequired) {
    const pendingSubmission = await findPendingProductSubmission(productId);
    if (pendingSubmission) {
      throw new SellerProductServiceError("SUBMISSION_PENDING", "This product already has an edit awaiting review.");
    }
    try {
      const updated = await updateSellerProduct(productId, sellerId, payload);
      if (!updated) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
      if (product.imageUrl && product.imageUrl !== payload.imageUrl) {
        const referencedUrls = await listReferencedSellerImageUrls();
        const currentReferencedUrls = await listReferencedSellerImageUrls();
        await deleteUploadThingFiles(
          getUnreferencedUploadThingFiles([product.imageUrl], [
            ...referencedUrls,
            ...currentReferencedUrls,
          ]),
        );
      }
      return { id: updated.id };
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new SellerProductServiceError("SLUG_CONFLICT", "A product with this name or URL already exists.");
      }
      throw error;
    }
  }
  try {
    const result = await createProductEditSubmission({
      productId,
      sellerId,
      slug,
      payload,
    });
    if (!result) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
    return result;
  } catch (error) {
    if (error instanceof Error && error.message === "PRODUCT_SUBMISSION_PENDING") {
      throw new SellerProductServiceError("SUBMISSION_PENDING", "This product already has an edit awaiting review.");
    }
    if (isUniqueConflict(error)) {
      throw new SellerProductServiceError("SLUG_CONFLICT", "A product with this name or URL already exists.");
    }
    throw error;
  }
}

export async function toggleSellerProductStock(
  productId: string,
  sellerId: string,
  enabled: boolean,
) {
  await requireSellerAccount(sellerId);
  const success = await setSellerProductStock({ productId, enabled });
  if (!success) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
}

export async function deleteSellerProduct(productId: string, sellerId: string) {
  await requireSellerAccount(sellerId);
  const product = await findSellerProduct(productId);
  if (!product) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
  const success = await softDeleteSellerProduct({ productId });
  if (!success) throw new SellerProductServiceError("PRODUCT_NOT_FOUND", "Product not found.");
  const referencedUrls = await listReferencedSellerImageUrls();
  const candidates = getUnreferencedUploadThingFiles([
    product.imageUrl,
  ], referencedUrls);
  await deleteUploadThingFiles(candidates);
}

export async function deleteSellerNewSubmission(submissionId: string, sellerId: string) {
  await requireSellerAccount(sellerId);
  if (!(await softDeleteNewSubmission(submissionId, sellerId))) {
    throw new SellerProductServiceError("SUBMISSION_NOT_FOUND", "Pending submission not found.");
  }
}

export async function getAdminProductSubmissionQueue() {
  return listPendingProductSubmissions();
}

export async function reviewProductSubmission(
  submissionId: string,
  adminId: string,
  decision: "approve" | "reject",
  reason?: string,
) {
  if (decision === "reject") {
    const trimmedReason = reason?.trim() ?? "";
    if (!trimmedReason) {
      throw new SellerProductServiceError("PAYLOAD_INVALID", "A rejection reason is required.");
    }
    if (!(await rejectProductSubmission({ submissionId, adminId, reason: trimmedReason }))) {
      throw new SellerProductServiceError("SUBMISSION_NOT_FOUND", "Pending submission not found.");
    }
    return { decision };
  }

  const submissions = await listPendingProductSubmissions();
  const submission = submissions.find((candidate) => candidate.id === submissionId);
  if (!submission) throw new SellerProductServiceError("SUBMISSION_NOT_FOUND", "Pending submission not found.");
  const parsedPayload = sellerProductPayloadSchema.safeParse(submission.payload);
  if (!parsedPayload.success) {
    throw new SellerProductServiceError("PAYLOAD_INVALID", "This submission contains invalid product details.");
  }
  const payload = parsedPayload.data;
  try {
    const result = await approveProductSubmission({
      submissionId,
      adminId,
      payload,
      slug: payload.slug,
    });
    if (!result) throw new SellerProductServiceError("SUBMISSION_NOT_FOUND", "Submission or seller account is no longer eligible.");
    const referencedUrls = await listReferencedSellerImageUrls();
    await deleteUploadThingFiles(
      getUnreferencedUploadThingFiles(result.obsoleteImageUrls, [
        payload.imageUrl,
        ...referencedUrls,
      ]),
    );
    return result;
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new SellerProductServiceError("SLUG_CONFLICT", "The product URL is already used by another product.");
    }
    throw error;
  }
}

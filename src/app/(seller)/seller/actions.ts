"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAuthError, requireSeller, type AuthActionResult } from "@/lib/authz";
import {
  deleteSellerNewSubmission,
  deleteSellerProduct,
  advanceSellerPacking,
  confirmSellerReturnedOrder,
  confirmSellerSettlement,
  getSellerProductForEdit,
  getSellerDashboard,
  submitSellerProduct,
  submitSellerProductEdit,
  toggleSellerProductStock,
  SellerProductServiceError,
} from "@/services/seller-product.service";

type SellerErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "DATABASE_ERROR"
  | "PRODUCT_NOT_FOUND"
  | "ORDER_NOT_FOUND"
  | "SUBMISSION_PENDING"
  | "SUBMISSION_NOT_FOUND"
  | "SLUG_CONFLICT"
  | "VALIDATION_ERROR"
  | "UNKNOWN_ERROR";

type SellerActionResult<T> = AuthActionResult<T, SellerErrorCode>;

function buildError<T = never>(
  code: SellerErrorCode,
  message: string,
  details?: Record<string, string>,
): SellerActionResult<T> {
  return { success: false, error: { code, message, details } };
}

function handleError(error: unknown): SellerActionResult<never> {
  if (error instanceof SellerProductServiceError) {
    const code: SellerErrorCode = error.code === "PRODUCT_NOT_FOUND"
      ? "PRODUCT_NOT_FOUND"
      : error.code === "ORDER_NOT_FOUND"
        ? "ORDER_NOT_FOUND"
        : error.code === "SELLER_PROFILE_INVALID"
          ? "FORBIDDEN"
          : error.code === "SUBMISSION_PENDING"
            ? "SUBMISSION_PENDING"
            : error.code === "SUBMISSION_NOT_FOUND"
              ? "SUBMISSION_NOT_FOUND"
              : error.code === "SLUG_CONFLICT"
                ? "SLUG_CONFLICT"
                : "VALIDATION_ERROR";
    return buildError(code, error.message);
  }
  console.error("[SellerProductAction] Operation failed.", error);
  return buildError("UNKNOWN_ERROR", "The request could not be completed. Please try again.");
}

async function sellerSession() {
  return requireSeller<SellerErrorCode, SellerActionResult<never>>(buildError);
}

const idSchema = z.string().trim().min(1).max(100);

export async function getSellerDashboardAction() {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  try {
    const data = await getSellerDashboard(authResult.userId);
    return {
      success: true as const,
      data: {
        products: data.products.map((product) => ({
          id: product.id,
          name: product.name,
          slug: product.slug,
          enabled: product.enabled,
          isPublished: product.isPublished,
          price: Number(product.price),
          salePrice: product.salePrice === null ? null : Number(product.salePrice),
          purchasePrice: product.purchasePrice === null ? null : Number(product.purchasePrice),
          variantsEnabled: product.variantsEnabled,
          variants: product.variants.map((variant) => ({
            id: variant.id,
            sku: variant.sku,
            enabled: variant.isActive,
          })),
          pendingEdit: product.submissions[0] !== undefined,
          updatedAt: product.updatedAt.toISOString(),
        })),
        submissions: data.submissions.map((submission) => ({
          id: submission.id,
          slug: submission.slug,
          status: submission.status,
          rejectionReason: submission.rejectionReason,
          submittedAt: submission.submittedAt.toISOString(),
          productName: submission.product?.name ?? null,
        })),
      },
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function getSellerProductForEditAction(productId: string) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(productId).success) return buildError("VALIDATION_ERROR", "Invalid product ID.");
  try {
    const product = await getSellerProductForEdit(productId, authResult.userId);
    return {
      success: true as const,
      data: {
        name: product.name,
        slug: product.slug,
        description: product.description ?? "",
        imageUrl: product.imageUrl ?? "",
        categoryId: product.categoryId ?? "",
        brandId: product.brandId ?? "",
        enabled: product.enabled,
        variantsEnabled: product.variantsEnabled,
        purchasePrice: Number(product.purchasePrice ?? 0),
        salePrice: Number(product.salePrice ?? product.price),
        mrp: Number(product.price),
        variants: product.variants.map((variant) => ({
          id: variant.id,
          sku: variant.sku,
          attributes: variant.attributes,
          purchasePrice: Number(variant.purchasePrice ?? 0),
          salePrice: Number(variant.salePrice ?? variant.price),
          mrp: Number(variant.price),
          imageUrl: variant.imageUrl ?? "",
          isActive: variant.isActive,
        })),
      },
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function submitSellerProductAction(input: unknown) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  try {
    const submission = await submitSellerProduct(input, authResult.userId);
    revalidatePath("/seller");
    revalidatePath("/admin/products/submissions");
    return { success: true as const, data: submission };
  } catch (error) {
    return handleError(error);
  }
}

export async function submitSellerProductEditAction(productId: string, input: unknown) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(productId).success) return buildError("VALIDATION_ERROR", "Invalid product ID.");
  try {
    const submission = await submitSellerProductEdit(productId, input, authResult.userId);
    revalidatePath("/seller");
    revalidatePath("/admin/products/submissions");
    return { success: true as const, data: submission };
  } catch (error) {
    return handleError(error);
  }
}

export async function toggleSellerProductStockAction(
  productId: string,
  enabled: boolean,
  variantId?: string,
) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  const parsed = z.object({ productId: idSchema, enabled: z.boolean(), variantId: idSchema.optional() }).safeParse({
    productId,
    enabled,
    variantId,
  });
  if (!parsed.success) return buildError("VALIDATION_ERROR", "Invalid stock update.");
  try {
    await toggleSellerProductStock(parsed.data.productId, authResult.userId, parsed.data.enabled, parsed.data.variantId);
    revalidatePath("/seller");
    revalidatePath("/products");
    return { success: true as const, data: null };
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteSellerProductAction(productId: string) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(productId).success) return buildError("VALIDATION_ERROR", "Invalid product ID.");
  try {
    await deleteSellerProduct(productId, authResult.userId);
    revalidatePath("/seller");
    revalidatePath("/products");
    return { success: true as const, data: null };
  } catch (error) {
    return handleError(error);
  }
}

export async function deleteSellerSubmissionAction(submissionId: string) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(submissionId).success) return buildError("VALIDATION_ERROR", "Invalid submission ID.");
  try {
    await deleteSellerNewSubmission(submissionId, authResult.userId);
    revalidatePath("/seller");
    return { success: true as const, data: null };
  } catch (error) {
    return handleError(error);
  }
}

export async function advanceSellerOrderPackingAction(orderId: string, expectedStatus: "PLACED" | "PACKING") {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(orderId).success || !["PLACED", "PACKING"].includes(expectedStatus)) return buildError("VALIDATION_ERROR", "Invalid order ID.");
  try {
    await advanceSellerPacking(orderId, authResult.userId, expectedStatus);
    revalidatePath("/seller");
    revalidatePath("/rider");
    revalidatePath("/admin/orders");
    return { success: true as const, data: null };
  } catch (error) {
    return handleError(error);
  }
}

export async function confirmSellerReturnedOrderAction(orderId: string) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(orderId).success) return buildError("VALIDATION_ERROR", "Invalid order ID.");
  try {
    await confirmSellerReturnedOrder(orderId, authResult.userId);
    revalidatePath("/seller");
    revalidatePath("/rider");
    revalidatePath("/admin/orders");
    return { success: true as const, data: null };
  } catch (error) {
    return handleError(error);
  }
}

export async function confirmSellerSettlementAction(orderId: string) {
  const authResult = await sellerSession();
  if (isAuthError(authResult)) return authResult;
  if (!idSchema.safeParse(orderId).success) return buildError("VALIDATION_ERROR", "Invalid settlement order ID.");
  try {
    await confirmSellerSettlement(orderId, authResult.userId);
    revalidatePath("/seller");
    revalidatePath("/admin/settlements");
    revalidatePath("/rider");
    return { success: true as const, data: null };
  } catch (error) {
    return handleError(error);
  }
}

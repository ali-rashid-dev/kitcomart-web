"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAuthError, requireAdmin, type AuthActionResult } from "@/lib/authz";
import { getAdminProductSubmissionQueue, reviewProductSubmission, SellerProductServiceError } from "@/services/seller-product.service";
import { sellerProductPayloadSchema } from "@/validations/seller-product";
import { getAppSettings, setProductReviewRequired } from "@/repositories/app-settings.repository";

type ReviewCode = "UNAUTHORIZED" | "FORBIDDEN" | "DATABASE_ERROR" | "SUBMISSION_NOT_FOUND" | "SLUG_CONFLICT" | "VALIDATION_ERROR" | "UNKNOWN_ERROR";
type ReviewResult<T> = AuthActionResult<T, ReviewCode>;

function buildError<T = never>(code: ReviewCode, message: string): ReviewResult<T> {
  return { success: false, error: { code, message } };
}

async function adminSession() {
  return requireAdmin<ReviewCode, ReviewResult<never>>(buildError);
}

export async function getProductReviewSettingAction() {
  const authResult = await adminSession();
  if (isAuthError(authResult)) return authResult;
  try {
    const settings = await getAppSettings();
    return {
      success: true as const,
      data: { productReviewRequired: settings?.productReviewRequired ?? true },
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function setProductReviewSettingAction(productReviewRequired: boolean) {
  const authResult = await adminSession();
  if (isAuthError(authResult)) return authResult;
  if (typeof productReviewRequired !== "boolean") {
    return buildError("VALIDATION_ERROR", "Invalid product review setting.");
  }
  try {
    const settings = await setProductReviewRequired(productReviewRequired);
    revalidatePath("/admin/products/submissions");
    revalidatePath("/seller");
    return {
      success: true as const,
      data: { productReviewRequired: settings.productReviewRequired },
    };
  } catch (error) {
    return handleError(error);
  }
}

function handleError(error: unknown): ReviewResult<never> {
  if (error instanceof SellerProductServiceError) {
    const code: ReviewCode = error.code === "SUBMISSION_NOT_FOUND"
      ? "SUBMISSION_NOT_FOUND"
      : error.code === "SLUG_CONFLICT"
        ? "SLUG_CONFLICT"
        : "VALIDATION_ERROR";
    return buildError(code, error.message);
  }
  console.error("[ProductSubmissionReview] Operation failed.", error);
  return buildError("UNKNOWN_ERROR", "The review could not be completed. Please try again.");
}

export async function getPendingProductSubmissionsAction() {
  const authResult = await adminSession();
  if (isAuthError(authResult)) return authResult;
  try {
    const submissions = await getAdminProductSubmissionQueue();
    return {
      success: true as const,
      data: submissions.map((submission) => {
        const parsed = sellerProductPayloadSchema.safeParse(submission.payload);
        return {
          id: submission.id,
          slug: submission.slug,
          submittedAt: submission.submittedAt.toISOString(),
          seller: submission.seller,
          productName: submission.product?.name ?? null,
          payload: parsed.success
            ? {
                name: parsed.data.name,
                description: parsed.data.description,
                purchasePrice: parsed.data.purchasePrice,
                salePrice: parsed.data.salePrice,
                mrp: parsed.data.mrp,
              }
            : null,
        };
      }),
    };
  } catch (error) {
    return handleError(error);
  }
}

export async function reviewProductSubmissionAction(
  submissionId: string,
  decision: "approve" | "reject",
  reason?: string,
) {
  const authResult = await adminSession();
  if (isAuthError(authResult)) return authResult;
  const parsed = z.object({
    submissionId: z.string().trim().min(1).max(100),
    decision: z.enum(["approve", "reject"]),
    reason: z.string().max(500).optional(),
  }).safeParse({ submissionId, decision, reason });
  if (!parsed.success) return buildError("VALIDATION_ERROR", "Invalid submission review details.");
  try {
    const result = await reviewProductSubmission(parsed.data.submissionId, authResult.userId, parsed.data.decision, parsed.data.reason);
    revalidatePath("/admin/products/submissions");
    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/seller");
    return { success: true as const, data: result };
  } catch (error) {
    return handleError(error);
  }
}

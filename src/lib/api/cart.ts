import { auth } from "@/lib/auth";
import {
  InvalidQuantityError,
  MixedStoreCartError,
  ProductDisabledError,
  ProductNotFoundError,
  VariantUnavailableError,
} from "@/services/cart.service";
import { ApiError } from "@/lib/api/http";
import { z } from "zod";

export async function getCartIdentity(request: Request): Promise<{ userId: string }> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) {
    throw new ApiError(401, "UNAUTHORIZED", "Sign in to manage your cart.");
  }
  return { userId: session.user.id };
}

export async function parseCartBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    throw new ApiError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
  }

  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "Please check your submitted information.",
      parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    );
  }
  return parsed.data;
}

export function throwCartApiError(error: unknown): never {
  if (error instanceof ProductNotFoundError) {
    throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  }
  if (error instanceof ProductDisabledError) {
    throw new ApiError(409, "PRODUCT_UNAVAILABLE", error.message);
  }
  if (error instanceof VariantUnavailableError) {
    throw new ApiError(409, "VARIANT_UNAVAILABLE", error.message);
  }
  if (error instanceof InvalidQuantityError) {
    throw new ApiError(400, "VALIDATION_ERROR", error.message);
  }
  if (error instanceof MixedStoreCartError) {
    throw new ApiError(409, "MIXED_STORE_CART", error.message);
  }
  throw error;
}

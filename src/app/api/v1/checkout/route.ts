import { auth } from "@/lib/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import {
  EmptyCartError,
  InsufficientStockError,
  placeOrder,
} from "@/services/order.service";
import { placeOrderSchema } from "@/validations/order";

export async function POST(request: Request) {
  return runApiRequest(async () => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      throw new ApiError(401, "UNAUTHORIZED", "Sign in to place an order.");
    }

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      throw new ApiError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
    }

    const parsed = placeOrderSchema.safeParse(input);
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

    try {
      return { data: await placeOrder(session.user.id, parsed.data), status: 201 };
    } catch (error) {
      if (error instanceof EmptyCartError) {
        throw new ApiError(409, "EMPTY_CART", error.message);
      }
      if (error instanceof InsufficientStockError) {
        throw new ApiError(409, "INSUFFICIENT_STOCK", error.message);
      }
      throw error;
    }
  });
}

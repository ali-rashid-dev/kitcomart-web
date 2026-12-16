import { auth } from "@/lib/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import {
  cancelUserOrder,
  getUserOrderDetail,
  OrderCannotCancelError,
  OrderNotFoundError,
} from "@/services/order.service";
import { cancelOrderSchema } from "@/validations/order";

async function requireUserId(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.id) {
    throw new ApiError(401, "UNAUTHORIZED", "Authentication is required.");
  }
  return session.user.id;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    const { id } = await params;
    const order = await getUserOrderDetail(userId, id);
    if (!order) {
      throw new ApiError(404, "ORDER_NOT_FOUND", `Order "${id}" was not found.`);
    }
    return { data: order };
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return runApiRequest(async () => {
    const userId = await requireUserId(request);
    const { id } = await params;

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      throw new ApiError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
    }

    const parsed = cancelOrderSchema.safeParse({ orderId: id, reason: (input as { reason?: unknown })?.reason });
    if (!parsed.success) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Please select a valid cancellation reason.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      );
    }

    try {
      return { data: await cancelUserOrder(userId, parsed.data) };
    } catch (error) {
      if (error instanceof OrderCannotCancelError) {
        throw new ApiError(409, "CANNOT_CANCEL", error.message);
      }
      if (error instanceof OrderNotFoundError) {
        throw new ApiError(404, "ORDER_NOT_FOUND", error.message);
      }
      throw error;
    }
  });
}

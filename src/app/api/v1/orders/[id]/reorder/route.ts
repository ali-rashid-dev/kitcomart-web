import { auth } from "@/lib/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import { OrderNotFoundError, reorderUserOrder } from "@/services/order.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return runApiRequest(async () => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      throw new ApiError(401, "UNAUTHORIZED", "Authentication is required.");
    }
    const { id } = await params;
    try {
      return { data: await reorderUserOrder(session.user.id, id) };
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        throw new ApiError(404, "ORDER_NOT_FOUND", error.message);
      }
      throw error;
    }
  });
}

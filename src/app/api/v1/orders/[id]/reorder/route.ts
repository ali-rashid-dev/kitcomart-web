import { requireCustomer } from "@/lib/api/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import { OrderNotFoundError, reorderUserOrder } from "@/services/order.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return runApiRequest(async () => {
    const { userId } = await requireCustomer(request.headers);
    const { id } = await params;
    try {
      return { data: await reorderUserOrder(userId, id) };
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        throw new ApiError(404, "ORDER_NOT_FOUND", error.message);
      }
      throw error;
    }
  });
}

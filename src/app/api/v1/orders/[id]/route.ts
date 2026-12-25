import { requireCustomer } from "@/lib/api/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import {
  getUserOrderDetail,
} from "@/services/order.service";

async function requireUserId(request: Request) {
  return (await requireCustomer(request.headers)).userId;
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
    await requireUserId(request);
    await params;
    throw new ApiError(
      403,
      "CANNOT_CANCEL",
      "Customers cannot change or cancel orders. Our rider will call you.",
    );
  });
}

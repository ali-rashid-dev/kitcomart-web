import { auth } from "@/lib/auth";
import { ApiError, runApiRequest } from "@/lib/api/http";
import { getUserOrders } from "@/services/order.service";

export async function GET(request: Request) {
  return runApiRequest(async () => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user?.id) {
      throw new ApiError(401, "UNAUTHORIZED", "Sign in to view your orders.");
    }
    return { data: await getUserOrders(session.user.id) };
  });
}

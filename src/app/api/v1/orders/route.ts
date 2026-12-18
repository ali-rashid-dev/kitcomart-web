import { requireCustomer } from "@/lib/api/auth";
import { runApiRequest } from "@/lib/api/http";
import { getUserOrders } from "@/services/order.service";

export async function GET(request: Request) {
  return runApiRequest(async () => {
    const { userId } = await requireCustomer(request.headers);
    return { data: await getUserOrders(userId) };
  });
}

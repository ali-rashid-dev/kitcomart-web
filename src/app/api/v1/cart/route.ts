import { runApiRequest } from "@/lib/api/http";
import { getCartIdentity } from "@/lib/api/cart";
import { getCartDetails } from "@/services/cart.service";

export function GET(request: Request) {
  return runApiRequest(async () => {
    const identity = await getCartIdentity(request);
    const cart = await getCartDetails(identity);
    return { data: cart };
  });
}

import { runApiRequest } from "@/lib/api/http";
import { getCartIdentity, parseCartBody, throwCartApiError } from "@/lib/api/cart";
import {
  addItemToCart,
  removeItemFromCart,
  updateItemQuantity,
} from "@/services/cart.service";
import {
  addToCartSchema,
  removeFromCartSchema,
  updateCartQuantitySchema,
} from "@/validations/cart";

export function POST(request: Request) {
  return runApiRequest(async () => {
    const identity = await getCartIdentity(request);
    const input = await parseCartBody(request, addToCartSchema);
    try {
      const cart = await addItemToCart(identity, input);
      return { data: cart };
    } catch (error) {
      throwCartApiError(error);
    }
  });
}

export function PATCH(request: Request) {
  return runApiRequest(async () => {
    const identity = await getCartIdentity(request);
    const input = await parseCartBody(request, updateCartQuantitySchema);
    try {
      const cart = await updateItemQuantity(identity, input);
      return { data: cart };
    } catch (error) {
      throwCartApiError(error);
    }
  });
}

export function DELETE(request: Request) {
  return runApiRequest(async () => {
    const identity = await getCartIdentity(request);
    const input = await parseCartBody(request, removeFromCartSchema);
    try {
      const cart = await removeItemFromCart(identity, input.productId, input.variantId);
      return { data: cart };
    } catch (error) {
      throwCartApiError(error);
    }
  });
}

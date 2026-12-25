export const DEFAULT_DELIVERY_FEE = 40;
export const DEFAULT_SERVICE_CHARGE = 20;

export function calculateDeliveryFee(subtotal: number, configuredFee = DEFAULT_DELIVERY_FEE): number {
  if (subtotal <= 0) return 0;
  return configuredFee;
}

export function calculatePlatformFee(subtotal: number, configuredFee = DEFAULT_SERVICE_CHARGE): number {
  if (subtotal <= 0) return 0;
  return configuredFee;
}

export function calculateOrderTotals(
  subtotal: number,
  fees: { deliveryFee?: number; serviceCharge?: number } = {},
) {
  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  const deliveryFee = calculateDeliveryFee(roundedSubtotal, fees.deliveryFee);
  const platformFee = calculatePlatformFee(roundedSubtotal, fees.serviceCharge);
  const total = Math.round((roundedSubtotal + deliveryFee + platformFee) * 100) / 100;

  return {
    subtotal: roundedSubtotal,
    deliveryFee,
    platformFee,
    total,
  };
}

export function filterOrderableCartItems<T extends {
  quantity: number;
  product: {
    enabled: boolean;
    isPublished?: boolean;
    deletedAt?: Date | null;
    variantsEnabled?: boolean;
    brand?: { enabled?: boolean } | null;
  };
  variant?: { isActive: boolean } | null;
}>(items: T[]): T[] {
  return items.filter((item) =>
    item.product.enabled &&
    item.product.isPublished !== false &&
    !item.product.deletedAt &&
    (!item.product.brand || item.product.brand.enabled) &&
    (!item.product.variantsEnabled || Boolean(item.variant?.isActive))
  );
}

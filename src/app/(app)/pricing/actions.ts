"use server";

import { getAppSettings } from "@/repositories/app-settings.repository";

export type PublicPricingResult =
  | { success: true; data: { deliveryFee: number; serviceCharge: number; deliveryTargetMinutes: number } }
  | { success: false; error: { message: string } };

export async function getPublicPricingAction(): Promise<PublicPricingResult> {
  try {
    const settings = await getAppSettings();
    if (!settings) {
      console.error("[Pricing] Default app settings are missing.");
      return { success: false, error: { message: "Pricing settings are temporarily unavailable." } };
    }
    return {
      success: true,
      data: {
        deliveryFee: Number(settings.deliveryFee),
        serviceCharge: Number(settings.serviceCharge),
        deliveryTargetMinutes: settings.deliveryTargetMinutes,
      },
    };
  } catch (error) {
    console.error("[Pricing] Failed to load public pricing.", error);
    return { success: false, error: { message: "Pricing settings are temporarily unavailable." } };
  }
}

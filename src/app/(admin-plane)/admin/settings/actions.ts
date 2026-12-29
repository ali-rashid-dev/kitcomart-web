"use server";

import { revalidatePath } from "next/cache";
import { isAuthError, requireAdmin, type AuthActionResult } from "@/lib/authz";
import { updateAppSettings } from "@/repositories/app-settings.repository";
import { appSettingsSchema } from "@/validations/app-settings";

type SettingsCode = "UNAUTHORIZED" | "FORBIDDEN" | "DATABASE_ERROR" | "VALIDATION_ERROR" | "UNKNOWN_ERROR";
type SettingsResult<T> = AuthActionResult<T, SettingsCode>;

function buildError<T = never>(code: SettingsCode, message: string): SettingsResult<T> {
  return { success: false, error: { code, message } };
}

export async function updateAppSettingsAction(input: unknown): Promise<SettingsResult<{
  deliveryFee: number;
  serviceCharge: number;
  deliveryTargetMinutes: number;
  productReviewRequired: boolean;
}>> {
  const authResult = await requireAdmin<SettingsCode, SettingsResult<never>>(buildError);
  if (isAuthError(authResult)) return authResult;

  const parsed = appSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return buildError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid settings.");
  }
  try {
    const settings = await updateAppSettings(parsed.data);
    revalidatePath("/admin/settings/delivery");
    revalidatePath("/checkout");
    revalidatePath("/cart");
    return {
      success: true,
      data: {
        deliveryFee: Number(settings.deliveryFee),
        serviceCharge: Number(settings.serviceCharge),
        deliveryTargetMinutes: settings.deliveryTargetMinutes,
        productReviewRequired: settings.productReviewRequired,
      },
    };
  } catch (error) {
    console.error("[AppSettingsAction] Failed to update settings.", error);
    return buildError("DATABASE_ERROR", "Could not save delivery settings.");
  }
}

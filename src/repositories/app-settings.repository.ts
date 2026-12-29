import prisma from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

const APP_SETTINGS_ID = "default";

export async function getAppSettings() {
  return prisma.appSettings.findUnique({ where: { id: APP_SETTINGS_ID } });
}

export async function updateAppSettings(input: {
  deliveryFee: number;
  serviceCharge: number;
  deliveryTargetMinutes: number;
  productReviewRequired?: boolean;
}) {
  const data: Prisma.AppSettingsCreateInput = input;
  return prisma.appSettings.upsert({
    where: { id: APP_SETTINGS_ID },
    create: { id: APP_SETTINGS_ID, ...data },
    update: data,
  });
}

export async function setProductReviewRequired(productReviewRequired: boolean) {
  return prisma.appSettings.upsert({
    where: { id: APP_SETTINGS_ID },
    create: { id: APP_SETTINGS_ID, productReviewRequired },
    update: { productReviewRequired },
  });
}

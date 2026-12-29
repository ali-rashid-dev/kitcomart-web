import { z } from "zod";

const rupeeAmount = z.coerce.number()
  .finite()
  .min(0)
  .max(1_000_000)
  .refine((amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-8, {
    message: "Amount can have at most two decimal places.",
  });

export const appSettingsSchema = z.object({
  deliveryFee: rupeeAmount,
  serviceCharge: rupeeAmount,
  deliveryTargetMinutes: z.coerce.number().int().min(1).max(1440),
  productReviewRequired: z.boolean().optional(),
});

export type AppSettingsInput = z.infer<typeof appSettingsSchema>;

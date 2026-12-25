import { DeliverySettingsForm } from "@/components/admin/DeliverySettingsForm";
import { getAppSettings } from "@/repositories/app-settings.repository";

export default async function DeliverySettingsPage() {
  const settings = await getAppSettings();
  if (!settings) throw new Error("Default app settings are missing; apply the reviewed development migration first.");
  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wider text-primary">Configuration</p>
        <h1 className="mt-1 font-display text-3xl">Delivery settings</h1>
      </header>
      <DeliverySettingsForm initial={{
        deliveryFee: Number(settings.deliveryFee),
        serviceCharge: Number(settings.serviceCharge),
        deliveryTargetMinutes: settings.deliveryTargetMinutes,
      }} />
    </div>
  );
}

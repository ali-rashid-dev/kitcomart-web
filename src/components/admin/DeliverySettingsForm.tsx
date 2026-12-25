"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateAppSettingsAction } from "@/app/(admin-plane)/admin/settings/actions";

export function DeliverySettingsForm({
  initial,
}: {
  initial: { deliveryFee: number; serviceCharge: number; deliveryTargetMinutes: number };
}) {
  const router = useRouter();
  const [deliveryFee, setDeliveryFee] = useState(String(initial.deliveryFee));
  const [serviceCharge, setServiceCharge] = useState(String(initial.serviceCharge));
  const [deliveryTargetMinutes, setDeliveryTargetMinutes] = useState(String(initial.deliveryTargetMinutes));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateAppSettingsAction({ deliveryFee, serviceCharge, deliveryTargetMinutes });
      if (!result.success) {
        setError(result.error.message);
        return;
      }
      setDeliveryFee(String(result.data.deliveryFee));
      setServiceCharge(String(result.data.serviceCharge));
      setDeliveryTargetMinutes(String(result.data.deliveryTargetMinutes));
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-5 rounded-xl border bg-card p-6">
      <p className="text-sm text-muted-foreground">These settings are snapshotted on each new order. Existing orders keep their original charges and delivery target.</p>
      <label className="block space-y-1 text-sm font-medium">
        Delivery fee (Rs)
        <Input type="number" min="0" max="1000000" step="0.01" required value={deliveryFee} onChange={(event) => setDeliveryFee(event.target.value)} />
      </label>
      <label className="block space-y-1 text-sm font-medium">
        Service charge (Rs)
        <Input type="number" min="0" max="1000000" step="0.01" required value={serviceCharge} onChange={(event) => setServiceCharge(event.target.value)} />
      </label>
      <label className="block space-y-1 text-sm font-medium">
        Delivery target (minutes)
        <Input type="number" min="1" max="1440" step="1" required value={deliveryTargetMinutes} onChange={(event) => setDeliveryTargetMinutes(event.target.value)} />
      </label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {saved && <p role="status" className="text-sm text-green-700">Delivery settings saved.</p>}
      <Button type="submit" disabled={isPending}>{isPending ? "Saving…" : "Save settings"}</Button>
    </form>
  );
}

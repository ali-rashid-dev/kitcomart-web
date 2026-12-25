"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  ChevronRight,
  Info,
  Loader2,
  MapPin,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { cartStore, cartTotals, formatPrice, useCartState } from "@/lib/cart/store";
import { formatMoney } from "@/lib/orders/store";
import { getPublicPricingAction } from "@/app/(app)/pricing/actions";
import { placeOrderAction } from "./actions";
import { getProfile } from "../profile/actions";

export default function CheckoutPage() {
  const router = useRouter();
  const { status, lines, totals: cartServerTotals } = useCartState();
  const activeLines = lines.filter((l) => l.enabled);
  const { subtotal, originalSubtotal, discountAmount, discountPercent, itemCount } = cartTotals(activeLines, {
    deliveryFee: cartServerTotals.deliveryFee,
    serviceCharge: cartServerTotals.platformFee,
  });
  const [pricingSettings, setPricingSettings] = useState<{
    deliveryFee: number;
    serviceCharge: number;
    deliveryTargetMinutes: number;
  } | null>(null);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const deliveryFee = pricingSettings?.deliveryFee ?? cartServerTotals.deliveryFee;
  const platformFee = pricingSettings?.serviceCharge ?? cartServerTotals.platformFee;
  const total = Math.round((subtotal + deliveryFee + platformFee) * 100) / 100;

  // Address form fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [house, setHouse] = useState("");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Metropolis");
  const [postal, setPostal] = useState("");
  const [notes, setNotes] = useState("");

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    void cartStore.load();
    getPublicPricingAction().then((result) => {
      if (result.success) {
        setPricingSettings(result.data);
        setPricingError(null);
      } else {
        setPricingError(result.error.message);
      }
    }).catch((error: unknown) => {
      console.error("[Checkout] Could not load current pricing.", error);
      setPricingError("Delivery pricing is unavailable. Please try again.");
    });
    // Attempt to load existing user profile address to prefill
    async function loadAddress() {
      try {
        const res = await getProfile();
        if (res.success && res.data) {
          if (res.data.name) setFullName(res.data.name);
          if (res.data.phone) setPhone(res.data.phone);
          if (res.data.houseNo) setHouse(res.data.houseNo);
          if (res.data.street) setStreet(res.data.street);
          if (res.data.area) setArea(res.data.area);
          if (res.data.city) setCity(res.data.city);
          if (res.data.postalCode) setPostal(res.data.postalCode);
        }
      } catch {
        // Fallback silently if unauthenticated or error
      } finally {
        setLoadingProfile(false);
      }
    }

    void loadAddress();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (activeLines.length === 0) {
      setFormError("Your cart is empty. Add items to your cart before checking out.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await placeOrderAction({
        fullName,
        phone,
        house,
        street,
        area,
        city,
        postal,
        notes: notes || undefined,
      });

      if (res.success) {
        void cartStore.load(true);
        router.push(`/orders/${res.data.id}`);
      } else {
        if (res.error.fieldErrors) {
          setFieldErrors(res.error.fieldErrors);
        }
        setFormError(res.error.message);
      }
    } catch {
      setFormError("An unexpected error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "loading" && lines.length === 0) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <div className="flex flex-col items-center justify-center space-y-4 text-center">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading checkout details...</p>
        </div>
      </main>
    );
  }

  if (lines.length === 0) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-16 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-2xl bg-muted/60 text-muted-foreground">
          <ShoppingBag className="size-8" />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Your cart is empty</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Add fresh groceries to your cart before proceeding to checkout.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90"
        >
          <ArrowLeft className="size-4" />
          Browse products
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/cart"
            className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Back to Cart
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold text-foreground">Checkout</h1>
        </div>
        <div className="hidden items-center gap-2 rounded-xl border border-secondary/20 bg-secondary/5 px-3 py-1.5 text-xs font-medium text-secondary sm:flex">
          <ShieldCheck className="size-4" />
          Secure 1-Click Order
        </div>
      </div>

      {formError && (
        <div role="alert" className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-8">
          {/* 1. Delivery Promise */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-secondary/10 text-secondary">
                  <CalendarClock className="size-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {pricingSettings ? `Delivery within ${pricingSettings.deliveryTargetMinutes} minutes` : "Loading delivery target…"}
                  </h2>
                  <p className="text-xs text-muted-foreground">Our rider will call you before confirming your order.</p>
                </div>
              </div>
              <span className="rounded-full bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
                {pricingSettings ? `${pricingSettings.deliveryTargetMinutes} minute target` : "Loading"}
              </span>
            </div>

            <div className="mt-5 rounded-xl border border-secondary/20 bg-secondary/5 p-4 text-xs text-muted-foreground">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 size-4 shrink-0 text-secondary" />
                <span>
                  The rider will call to verify the packed items. You cannot edit or cancel the order online.
                </span>
              </div>
            </div>
            {pricingError && <p role="alert" className="mt-3 text-sm text-destructive">{pricingError}</p>}
          </section>

          {/* 2. Delivery Address Section */}
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <MapPin className="size-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">Delivery Address</h2>
                <p className="text-xs text-muted-foreground">Where should we drop off your groceries?</p>
              </div>
            </div>

            {loadingProfile && (
              <p className="mt-4 text-xs text-muted-foreground animate-pulse">Loading saved address details...</p>
            )}

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="fullName" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Full Name *
                </label>
                <input
                  id="fullName"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alex Morgan"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.fullName && <p className="mt-1 text-xs text-destructive">{fieldErrors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="phone" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Phone Number *
                </label>
                <input
                  id="phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 000-0000"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.phone && <p className="mt-1 text-xs text-destructive">{fieldErrors.phone}</p>}
              </div>

              <div>
                <label htmlFor="house" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  House / Apt / Suite *
                </label>
                <input
                  id="house"
                  type="text"
                  required
                  value={house}
                  onChange={(e) => setHouse(e.target.value)}
                  placeholder="Apt 4B, Building 12"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.house && <p className="mt-1 text-xs text-destructive">{fieldErrors.house}</p>}
              </div>

              <div>
                <label htmlFor="street" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Street Name *
                </label>
                <input
                  id="street"
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="742 Evergreen Terrace"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.street && <p className="mt-1 text-xs text-destructive">{fieldErrors.street}</p>}
              </div>

              <div>
                <label htmlFor="area" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Area / Neighborhood *
                </label>
                <input
                  id="area"
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Downtown / Sector 4"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.area && <p className="mt-1 text-xs text-destructive">{fieldErrors.area}</p>}
              </div>

              <div>
                <label htmlFor="city" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  City *
                </label>
                <input
                  id="city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Springfield"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.city && <p className="mt-1 text-xs text-destructive">{fieldErrors.city}</p>}
              </div>

              <div>
                <label htmlFor="postal" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Postal Code *
                </label>
                <input
                  id="postal"
                  type="text"
                  required
                  value={postal}
                  onChange={(e) => setPostal(e.target.value)}
                  placeholder="90210"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                {fieldErrors.postal && <p className="mt-1 text-xs text-destructive">{fieldErrors.postal}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="notes" className="block text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Delivery Notes (Optional)
                </label>
                <input
                  id="notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ring doorbell or leave at front desk"
                  className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Sidebar: Order Items & Payment Summary */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft lg:sticky lg:top-6">
            <h2 className="font-display text-lg font-bold text-foreground">Order Summary</h2>

            {/* Items snippet */}
            <ul className="mt-4 max-h-56 divide-y divide-border overflow-y-auto pr-1">
              {activeLines.map((line) => (
                <li key={line.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-foreground">{line.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {line.unit}{line.sku ? ` · ${line.sku}` : ""}
                      <br />
                      Qty: {line.quantity} × {formatPrice(line.effectivePrice ?? line.price)}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatPrice(line.total)}
                  </span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-3 border-t border-border pt-4 text-sm">
              {discountAmount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Original Price (MRP)</dt>
                  <dd className="font-semibold tabular-nums text-muted-foreground line-through">
                    {formatMoney(originalSubtotal)}
                  </dd>
                </div>
              )}

              {discountAmount > 0 && (
                <div className="flex justify-between text-destructive font-medium">
                  <dt className="flex items-center gap-1.5">
                    <span>Discount Savings</span>
                    <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-bold text-destructive">
                      {discountPercent}% OFF
                    </span>
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    − {formatMoney(discountAmount)}
                  </dd>
                </div>
              )}

              <div className="flex justify-between">
                <dt className="text-muted-foreground">
                  Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
                </dt>
                <dd className="font-semibold tabular-nums text-foreground">{formatMoney(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Delivery Fee</dt>
                <dd className="font-semibold tabular-nums text-foreground">
                  {formatMoney(deliveryFee)}
                </dd>
              </div>

              {subtotal > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Service Charge</dt>
                  <dd className="font-semibold tabular-nums text-foreground">
                    {formatMoney(platformFee)}
                  </dd>
                </div>
              )}

              <div className="flex justify-between">
                <dt className="text-muted-foreground">Payment</dt>
                <dd className="font-semibold">Cash on delivery</dd>
              </div>

              <div className="flex items-baseline justify-between border-t border-border pt-3">
                <dt className="font-bold text-foreground">Total</dt>
                <dd className="font-display text-xl font-bold tabular-nums text-foreground">
                  {formatMoney(total)}
                </dd>
              </div>
            </dl>

            <button
              type="submit"
              disabled={submitting || !pricingSettings || Boolean(pricingError)}
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-semibold text-primary-foreground shadow-[var(--shadow-button)] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-5 animate-spin" />
                  Placing order...
                </>
              ) : !pricingSettings ? (
                <>Loading pricing…</>
              ) : (
                <>
                  Place Order
                  <ChevronRight className="size-5" />
                </>
              )}
            </button>
          </section>
        </div>
      </form>
    </main>
  );
}

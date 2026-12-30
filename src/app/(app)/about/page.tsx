import type { Metadata } from "next";
import Link from "next/link";
import {
  ShoppingBag,
  Clock,
  ShieldCheck,
  Truck,
  HeartHandshake,
  Users,
  Award,
  ArrowRight,
  CheckCircle,
  MapPin,
  Sparkles,
} from "lucide-react";

export const metadata: Metadata = {
  title: "About KitcoMart — Fast, Quality, Low-Price Shopping",
  description:
    "Learn how KitcoMart combines fast doorstep delivery, high quality, and low prices for daily products and monthly grocery stock-ups.",
};

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12 flex flex-col gap-12">
      {/* ── 1. Hero Header Section ────────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/40 p-8 sm:p-12 border border-border/80 shadow-soft">
        <div className="relative z-10 max-w-3xl flex flex-col gap-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-3.5 py-1 text-xs font-bold text-primary w-fit">
            <Sparkles className="size-3.5" />
            <span>Quick E-commerce for Everyday Needs</span>
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            Fast, High-Quality Shopping for Daily Products & Monthly Groceries
          </h1>

          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            KitcoMart brings quick e-commerce to everyday life with low prices, carefully selected quality products, and fast doorstep delivery for daily essentials and monthly grocery stock-ups.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/products"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs sm:text-sm font-semibold text-primary-foreground shadow-soft hover:bg-primary/90 transition-all hover:scale-[1.01]"
            >
              <ShoppingBag className="size-4" />
              Start Shopping
            </Link>
            <Link
              href="/delivery-information"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-card px-5 py-3 text-xs sm:text-sm font-medium text-foreground hover:bg-accent transition-colors"
            >
              Explore Delivery Hubs
            </Link>
          </div>
        </div>

        {/* Decorative subtle element */}
        <div className="absolute -right-12 -bottom-12 size-64 rounded-full bg-primary/5 blur-2xl pointer-events-none" />
      </section>

      {/* ── 2. Our Core Pillars ───────────────────────────────────────────── */}
      <section className="flex flex-col gap-6">
        <div className="text-center max-w-2xl mx-auto flex flex-col gap-2">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
            Why KitcoMart Is the Smart Choice for Everyday Shopping
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground">
            We focus on four unyielding operational standards that set us apart from traditional supermarkets.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col gap-3 shadow-xs hover:border-primary/40 transition-colors">
            <div className="size-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Clock className="size-6" />
            </div>
            <h3 className="font-bold text-base text-foreground">New orders within 20 minutes</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Place an order any time; newly placed orders are due within 20 minutes.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col gap-3 shadow-xs hover:border-primary/40 transition-colors">
            <div className="size-12 rounded-xl bg-success/10 text-success-text flex items-center justify-center">
              <ShieldCheck className="size-6" />
            </div>
            <h3 className="font-bold text-base text-foreground">100% Quality Guarantee</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Sealed packaged products sourced directly from trusted manufacturers. If an item is damaged or defective, notify us within 24 hours for a full replacement.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col gap-3 shadow-xs hover:border-primary/40 transition-colors">
            <div className="size-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Truck className="size-6" />
            </div>
            <h3 className="font-bold text-base text-foreground">Faisalabad Local Reach</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Dedicated fulfillment centers strategically situated near Canal Road and Kohinoor City for rapid sector dispatch.
            </p>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-6 flex flex-col gap-3 shadow-xs hover:border-primary/40 transition-colors">
            <div className="size-12 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <HeartHandshake className="size-6" />
            </div>
            <h3 className="font-bold text-base text-foreground">Transparent Charges</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Rs. 40 delivery charge and Rs. 20 service charge.
            </p>
          </div>
        </div>
      </section>

      {/* ── 3. Impact Stats Counters ───────────────────────────────────────── */}
      <section className="rounded-3xl border border-border bg-card p-8 sm:p-10 shadow-xs">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-center divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="flex flex-col gap-1 p-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-primary">50,000+</span>
            <span className="text-xs font-medium text-muted-foreground">Orders Delivered</span>
          </div>

          <div className="flex flex-col gap-1 p-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-primary">99.4%</span>
            <span className="text-xs font-medium text-muted-foreground">On-Time Delivery</span>
          </div>

          <div className="flex flex-col gap-1 p-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-primary">15+</span>
            <span className="text-xs font-medium text-muted-foreground">Faisalabad Sectors</span>
          </div>

          <div className="flex flex-col gap-1 p-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-primary">100%</span>
            <span className="text-xs font-medium text-muted-foreground">Quality Guarantee</span>
          </div>
        </div>
      </section>

      {/* ── 4. Our Story Section ───────────────────────────────────────────── */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div className="flex flex-col gap-4">
          <span className="text-xs font-bold uppercase tracking-wider text-primary">Our Journey</span>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-foreground">
            From Trusted Manufacturers to Your Kitchen Table
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Founded with the goal of modernizing grocery distribution, KitcoMart connects trusted consumer goods manufacturers and distributors directly with households.
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            By operating a centralized warehouse model, we eliminate supermarket markups, maintain strict inventory control, and deliver orders within 20 minutes.
          </p>

          <ul className="space-y-2 pt-2 text-xs font-semibold text-foreground">
            <li className="flex items-center gap-2">
              <CheckCircle className="size-4 text-emerald-500 shrink-0" />
              <span>Direct brand sourcing for flour, rice, oils, spices &amp; household staples</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="size-4 text-emerald-500 shrink-0" />
              <span>Insulated temperature-controlled delivery boxes</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle className="size-4 text-emerald-500 shrink-0" />
              <span>Dedicated WhatsApp helpline and responsive support team</span>
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-border bg-accent/30 p-8 flex flex-col gap-6">
          <h3 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
            <MapPin className="size-5 text-primary" />
            Serving All Key Faisalabad Communities
          </h3>
          <p className="text-xs text-muted-foreground">
            Our delivery fleet serves:
          </p>

          <div className="grid grid-cols-2 gap-2 text-xs font-medium text-foreground">
            <span className="rounded-xl bg-card p-3 border border-border">Kohinoor City</span>
            <span className="rounded-xl bg-card p-3 border border-border">D-Ground</span>
            <span className="rounded-xl bg-card p-3 border border-border">Canal Road</span>
            <span className="rounded-xl bg-card p-3 border border-border">People's Colony #1 &amp; #2</span>
            <span className="rounded-xl bg-card p-3 border border-border">Madina Town</span>
            <span className="rounded-xl bg-card p-3 border border-border">Susan Road</span>
            <span className="rounded-xl bg-card p-3 border border-border">Eden Gardens</span>
            <span className="rounded-xl bg-card p-3 border border-border">Officers Colony</span>
          </div>

          <Link
            href="/contact"
            className="inline-flex items-center justify-between text-xs font-bold text-primary hover:underline pt-2"
          >
            <span>Have questions about coverage in your area?</span>
            <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}

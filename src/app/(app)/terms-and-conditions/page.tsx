import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Shield, Scale, Clock, Truck, Lock } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms & Conditions — KitcoMart",
  description:
    "Read the terms and conditions for fast, high-quality, low-price quick e-commerce, 20-minute grocery delivery, charges, and refunds with KitcoMart.",
};

export default function TermsAndConditionsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12 flex flex-col gap-8">
      {/* ── 1. Page Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
          <FileText className="size-4" />
          <span>Legal Agreement</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
          Terms &amp; Conditions
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Last updated: September 2026 • Valid for KitcoMart  services in Faisalabad, Pakistan.
        </p>
      </div>

      {/* ── 2. Table of Contents ───────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border bg-card p-5 text-xs text-muted-foreground flex flex-col gap-2">
        <span className="font-bold text-foreground uppercase tracking-wider text-[11px]">Table of Contents</span>
        <ol className="list-decimal list-inside space-y-1 font-medium text-foreground">
          <li>Acceptance of Terms</li>
          <li>Service Scope &amp; Faisalabad Deliveries</li>
          <li>Delivery Timing</li>
          <li>Delivery &amp; Service Charges</li>
          <li>Product Pricing &amp; Fresh Weight Variances</li>
          <li>Cancellations, Quality Guarantee &amp; Refunds</li>
          <li>Governing Law &amp; Jurisdiction</li>
        </ol>
      </div>

      {/* ── 3. Content Sections ────────────────────────────────────────────── */}
      <article className="prose prose-sm dark:prose-invert max-w-none text-xs sm:text-sm text-muted-foreground leading-relaxed flex flex-col gap-8">
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">1. Acceptance of Terms</h2>
          <p>
            By accessing or using the KitcoMart website, mobile application, or grocery delivery service, you agree to be bound by these Terms &amp; Conditions. If you do not agree to these terms, please refrain from placing orders through our service.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">2. Service Scope &amp; Faisalabad Deliveries</h2>
          <p>
            KitcoMart provides grocery delivery to selected residential and commercial zones across Faisalabad, Pakistan. We reserve the right to restrict delivery to designated postal sectors (including Kohinoor City, D-Ground, Canal Road, People's Colony, Madina Town, Susan Road, and neighboring areas).
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">3. Delivery Timing</h2>
          <p>
            New orders may be placed at any time and are due to be delivered within <strong>20 minutes of placement</strong>. There is no daily cutoff or fixed delivery window. Previously placed orders may retain their scheduled delivery slot.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">4. Delivery &amp; Service Charges</h2>
          <p>
            Delivery and service charges:
          </p>
          <div className="overflow-hidden rounded-xl border border-border bg-card my-2">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted text-foreground font-bold border-b border-border">
                <tr>
                  <th className="p-3">Order Value</th>
                  <th className="p-3">Delivery Charge</th>
                  <th className="p-3">Service Charge</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                <tr className="bg-primary/5">
                  <td className="p-3 font-bold text-foreground">All orders</td>
                  <td className="p-3 font-bold text-foreground">Rs. 40</td>
                  <td className="p-3 font-bold text-foreground">Rs. 20</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">5. Product Pricing &amp; Taxes</h2>
          <p>
            All prices listed are in Pakistani Rupees (PKR) and include applicable taxes. We strive for 100% accuracy in item descriptions and list pricing across all packaged grocery lines.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">6. Cancellations, Quality Guarantee &amp; Refunds</h2>
          <p>
            Orders can be canceled free of charge before they are marked out for delivery. If an item delivered is damaged or defective, notify us within 24 hours for a full replacement.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold text-foreground font-display">7. Governing Law &amp; Jurisdiction</h2>
          <p>
            These terms are governed by and construed in accordance with the laws of the Islamic Republic of Pakistan. Any legal disputes arising out of the use of KitcoMart services shall be subject to the exclusive jurisdiction of the courts in Faisalabad, Punjab.
          </p>
        </section>
      </article>

      {/* ── 4. Contact Footer Box ────────────────────────────────────────── */}
      <div className="rounded-2xl border border-border bg-card p-6 text-xs text-muted-foreground flex items-center justify-between gap-4">
        <span>Have questions about our terms? Contact our support team.</span>
        <Link href="/contact" className="font-bold text-primary hover:underline">
          Contact Us →
        </Link>
      </div>
    </main>
  );
}

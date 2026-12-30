import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FAQs — Daily Essentials & Monthly Groceries",
  description:
    "FAQs about KitcoMart quick e-commerce, 20-minute delivery, high-quality daily products, low prices, monthly groceries, charges, payments, and refunds.",
  alternates: { canonical: "/faqs" },
};

export default function FAQsLayout({ children }: { children: React.ReactNode }) {
  return children;
}

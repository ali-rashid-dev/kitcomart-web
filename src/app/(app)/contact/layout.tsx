import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact KitcoMart — Quick E-commerce Support",
  description:
    "Contact KitcoMart for fast, high-quality, low-price quick e-commerce support, daily product questions, monthly grocery orders, and delivery help.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}

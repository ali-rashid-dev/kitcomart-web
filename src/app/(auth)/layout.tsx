import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "KitcoMart Account",
  description: "Sign in or create a KitcoMart account for fast daily essentials and monthly grocery shopping.",
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}

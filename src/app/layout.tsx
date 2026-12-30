import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { cookies } from "next/headers";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider, type ThemeMode } from "@/components/theme/theme-provider";
import { NextSSRPlugin } from "@uploadthing/react/next-ssr-plugin";
import { extractRouterConfig } from "uploadthing/server";
import { ourFileRouter } from "@/app/api/uploadthing/core";
import "./globals.css";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  metadataBase: new URL("https://kitcomart.com"),
  title: "KitcoMart — Fast Daily Essentials & Monthly Groceries",
  description:
    "Fast delivery, affordable prices, quality products, easy shopping, secure payments, wide range, discounts, satisfaction, and easy returns for daily products and monthly groceries.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "KitcoMart — Fast Daily Essentials & Monthly Groceries",
    description:
      "Fast delivery, affordable prices, quality products, easy shopping, secure payments, wide range, discounts, satisfaction, and easy returns for daily products and monthly groceries.",
    url: "/",
    siteName: "KitcoMart",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "KitcoMart — Fast Daily Essentials & Monthly Groceries",
    description:
      "Fast delivery, affordable prices, quality products, easy shopping, secure payments, wide range, discounts, satisfaction, and easy returns.",
  },
  robots: { index: true, follow: true },
  icons: {
    icon: "/icon.png",
    shortcut: "/favicon.ico",
    apple: "/icon.png",
  },
};

const themeBootstrap = `(() => {
  const valid = ["light", "dark", "system"];
  const cookie = document.cookie.split("; ").find((item) => item.startsWith("kitcomart-theme="));
  const stored = cookie?.split("=")[1];
  const mode = valid.includes(stored) ? stored : document.documentElement.dataset.themeMode || "system";
  const dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.classList.toggle("light", !dark);
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const color = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = color;
})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const cookieMode = cookieStore.get("kitcomart-theme")?.value;
  const initialMode: ThemeMode =
    cookieMode === "light" || cookieMode === "dark" ? cookieMode : "system";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme-mode={initialMode}
      className={cn(
        "h-full",
        "antialiased",
        "font-sans",
        initialMode === "dark" && "dark",
        initialMode === "light" && "light",
      )}
    >
      <Script id="theme-bootstrap" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider initialMode={initialMode}>
          <NextSSRPlugin routerConfig={extractRouterConfig(ourFileRouter)} />
          <TooltipProvider delayDuration={100}>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

export async function generateViewport(): Promise<Viewport> {
  const cookieStore = await cookies();
  const mode = cookieStore.get("kitcomart-theme")?.value;
  return {
    themeColor: mode === "dark" ? "#1A1512" : "#FAF6F0",
  };
}

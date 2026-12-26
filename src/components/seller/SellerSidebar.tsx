"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, Package, ShoppingBag } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/seller#dashboard", label: "Dashboard", icon: LayoutDashboard, hash: "dashboard" },
  { href: "/seller#products", label: "Products", icon: Package, hash: "products" },
  { href: "/seller#orders", label: "Orders", icon: ShoppingBag, hash: "orders" },
] as const;

export function SellerSidebar() {
  const pathname = usePathname();
  const [hash, setHash] = useState("");

  useEffect(() => {
    const syncHash = () => setHash(window.location.hash.replace("#", ""));
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, []);

  const activeHash = hash || "dashboard";

  return (
    <>
      <aside className="hidden w-56 shrink-0 border-r bg-background p-4 md:block">
        <nav aria-label="Seller navigation" className="space-y-1">
          {items.map((item) => {
            const active = pathname === "/seller" && activeHash === item.hash;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                  active ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <nav aria-label="Seller navigation" className="flex gap-2 overflow-x-auto border-b bg-background px-4 py-3 md:hidden">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "shrink-0 rounded-lg px-3 py-2 text-sm",
              pathname === "/seller" && (hash || "dashboard") === item.hash
                ? "bg-primary/10 font-medium text-primary"
                : "text-muted-foreground",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}

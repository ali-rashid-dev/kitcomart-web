import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export default async function SellerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, banned: true },
  });
  if (!user || user.banned || user.role !== "SELLER") redirect("/");

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
          <Link href="/seller" className="font-display text-xl font-semibold">Kitcomart Seller</Link>
          <div className="flex gap-4 text-sm">
            <Link href="/seller">Dashboard</Link>
            <Link href="/seller/products/new">New product</Link>
            <Link href="/">Customer site</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8">{children}</main>
    </div>
  );
}

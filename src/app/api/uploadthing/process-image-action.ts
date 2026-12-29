"use server";

import { getSession } from "@/lib/authz";
import prisma from "@/lib/prisma";
import { uploadProductImage } from "@/lib/product-image";

export async function processProductImageAction(sourceUrl: string) {
  const session = await getSession();
  if (!session?.user) {
    return { success: false as const, error: "You must be signed in to upload a product image." };
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true, banned: true },
  });
  if (!user || user.banned || (user.role !== "ADMIN" && user.role !== "SELLER")) {
    return { success: false as const, error: "You cannot upload a product image." };
  }
  try {
    const imageUrl = await uploadProductImage(sourceUrl);
    return { success: true as const, imageUrl };
  } catch (error) {
    console.error("[ProductImages] Failed to process product image.", error);
    return {
      success: false as const,
      error: error instanceof Error ? error.message : "Unable to process the product image.",
    };
  }
}

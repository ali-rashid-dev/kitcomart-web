import type { Metadata } from "next";
import { HomeLayout } from "@/components/home/HomeLayout";
import { listCustomerCategories } from "@/repositories/category.repository";
import { listCustomerProducts } from "@/repositories/product.repository";
import { toCustomerProduct } from "@/components/products/data";
import { getActiveAdBanners } from "@/repositories/ad-banner.repository";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "KitcoMart — Quick E-commerce for Everyday Needs",
  description:
    "Fast delivery, affordable prices, quality products, easy online shopping, secure payments, wide product range, exclusive discounts, customer satisfaction, and easy returns for daily products and monthly groceries.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "KitcoMart — Fast Daily Essentials & Monthly Groceries",
    description:
      "Fast delivery, affordable prices, quality products, easy shopping, secure payments, wide range, discounts, satisfaction, and easy returns for daily products and monthly groceries.",
  },
};

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let dbCategories: Awaited<ReturnType<typeof listCustomerCategories>> = [];
  let dbProducts: Awaited<ReturnType<typeof listCustomerProducts>> = [];
  let productsFailedToLoad = false;
  let activeAds: Awaited<ReturnType<typeof getActiveAdBanners>> = [];

  try {
    dbCategories = await listCustomerCategories({});
  } catch (error) {
    console.error("Error loading categories for home page:", error);
  }

  try {
    dbProducts = await listCustomerProducts({ take: 30 });
  } catch (error) {
    console.error("Error loading products for home page:", error);
    productsFailedToLoad = true;
  }

  try {
    activeAds = await getActiveAdBanners();
  } catch (error) {
    console.error("Error loading active ad banners for home page:", error);
  }

  const allCustomerProducts = dbProducts.map(toCustomerProduct);
  const recentProducts = allCustomerProducts.slice(0, 10);
  const moreProducts = allCustomerProducts.slice(10, 20);

  return (
    <>
      <h1 className="sr-only">kitcomart — Grocery Essentials</h1>
      <HomeLayout
        categories={dbCategories}
        products={allCustomerProducts}
        recentProducts={recentProducts}
        moreProducts={moreProducts}
        productsFailedToLoad={productsFailedToLoad}
        dealProduct={null}
        dealCompareAtPrice={null}
        activeAds={activeAds}
      />
      <Footer />
    </>
  );
}

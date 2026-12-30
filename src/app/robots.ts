import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin/",
        "/seller/",
        "/rider/",
        "/cart",
        "/checkout",
        "/orders/",
        "/profile",
        "/notification",
        "/login",
        "/signup",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: "https://kitcomart.com/sitemap.xml",
  };
}

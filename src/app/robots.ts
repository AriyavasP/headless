import type { MetadataRoute } from "next";
import { isIndexableSite, siteUrl } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  if (!isIndexableSite()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/auth/",
        "/cart/",
        "/checkout/",
        "/account/",
        "/login/",
        "/register/",
        "/wishlist/",
        "/notifications/",
      ],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  if (!site.live) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      // Product photos (/img/<id>?w=) stay crawlable for Google Images and Merchant Center.
      allow: ["/", "/img/"],
      // Filtered, sorted and paged shop views (?q=, ?sort=, ?min=...) are endless variations of the
      // same pages and each one costs a full render. Crawlers get every item from the sitemap instead.
      disallow: ["/admin", "/account", "/api/", "/cart", "/order/", "/*?"],
    },
    sitemap: `${site.url}/sitemap.xml`,
  };
}

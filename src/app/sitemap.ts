import type { MetadataRoute } from "next";
import { guides } from "@/lib/guides";
import { categories, getProducts, productUrl } from "@/lib/catalogue";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/gifts", "/we-buy", "/about", "/shipping", "/returns", "/privacy", "/terms", "/contact"].map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.6,
  }));
  pages.push(...["/guides", ...guides.map((g) => `/guides/${g.slug}`)].map((path) => ({ url: `${site.url}${path}`, changeFrequency: "weekly" as const, priority: 0.5 })));

  const cats = categories.map((c) => ({ url: `${site.url}/shop/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 }));
  const products = (await getProducts()).map((p) => ({ url: productUrl(p), changeFrequency: "weekly" as const, priority: 0.5 }));
  return [...pages, ...cats, ...products];
}

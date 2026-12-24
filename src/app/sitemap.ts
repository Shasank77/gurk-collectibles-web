import type { MetadataRoute } from "next";
import { guides } from "@/lib/guides";
import { categories, getProducts, productUrl } from "@/lib/catalogue";
import { site } from "@/lib/site";
import { setDirectory } from "@/lib/sets";
import { lastModified } from "@/lib/structuredData";
import { sitemapImages } from "@/lib/images";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/gifts", "/we-buy", "/about", "/shipping", "/returns", "/privacy", "/terms", "/contact", "/promos/eb-games"].map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.6,
  }));
  pages.push(...["/guides", ...guides.map((g) => `/guides/${g.slug}`)].map((path) => ({ url: `${site.url}${path}`, changeFrequency: "weekly" as const, priority: 0.5 })));

  const cats = categories.map((c) => ({ url: `${site.url}/shop/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 }));
  const all = await getProducts();
  const sets = [{ url: `${site.url}/sets`, changeFrequency: "daily" as const, priority: 0.6 }].concat(
    setDirectory(all).map((s) => ({ url: `${site.url}/sets/${s.slug}`, changeFrequency: "daily" as const, priority: 0.5 })),
  );
  // lastModified from the Sheet's Listed date, so Google rechecks newly listed items first.
  // Images too, so the card pictures can bring people in from Google Images.
  const products = all.map((p) => ({
    url: productUrl(p),
    ...lastModified(p.listed),
    changeFrequency: "weekly" as const,
    priority: 0.5,
    ...(p.images.length && { images: sitemapImages(p.images) }),
  }));
  return [...pages, ...cats, ...sets, ...products];
}

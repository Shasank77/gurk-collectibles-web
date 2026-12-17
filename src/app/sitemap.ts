import type { MetadataRoute } from "next";
import { guides } from "@/lib/guides";
import { categories, getProducts, productUrl } from "@/lib/catalogue";
import { site } from "@/lib/site";
import { pokemonDirectory } from "@/lib/pokemon";
import { setDirectory } from "@/lib/sets";
import { lastModified } from "@/lib/structuredData";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/shop", "/gifts", "/we-buy", "/about", "/shipping", "/returns", "/privacy", "/terms", "/contact", "/promos/eb-games", "/pokemon"].map((path) => ({
    url: `${site.url}${path}`,
    changeFrequency: "weekly" as const,
    priority: path === "" ? 1 : 0.6,
  }));
  pages.push(...["/guides", ...guides.map((g) => `/guides/${g.slug}`)].map((path) => ({ url: `${site.url}${path}`, changeFrequency: "weekly" as const, priority: 0.5 })));

  const cats = categories.map((c) => ({ url: `${site.url}/shop/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 }));
  const all = await getProducts();
  cats.push(...pokemonDirectory(all).filter((e) => e.count > 1).map((e) => ({ url: `${site.url}/pokemon/${e.slug}`, changeFrequency: "daily" as const, priority: 0.5 })));
  const sets = [{ url: `${site.url}/sets`, changeFrequency: "daily" as const, priority: 0.6 }].concat(
    setDirectory(all).map((s) => ({ url: `${site.url}/sets/${s.slug}`, changeFrequency: "daily" as const, priority: 0.5 })),
  );
  // lastModified from the Sheet's Listed date, so Google rechecks newly listed items first.
  const products = all.map((p) => ({ url: productUrl(p), ...lastModified(p.listed), changeFrequency: "weekly" as const, priority: 0.5 }));
  return [...pages, ...cats, ...sets, ...products];
}

import type { Product } from "@/lib/catalogue";

/** SKU without the unit suffix, e.g. "S003-2" -> "S003". */
export const baseSku = (sku: string) => sku.replace(/-\d+$/, "");

export type FeaturedDeal = { product: Product; left: number; skus: string[] };

/**
 * The promoted item on the home and shop pages: every unit of FEATURED (a base SKU, default "S003",
 * Surging Sparks booster box, 4 Dec 2026) that is still for sale. Set FEATURED to another SKU in
 * Cloudflare to promote something else, or "none" to hide the section. Hidden when nothing is left.
 */
export function featuredDeal(products: Product[], env: Record<string, string | undefined> = process.env): FeaturedDeal | null {
  const want = (env.FEATURED ?? "S003").trim().toUpperCase();
  if (!want || want === "NONE") return null;
  const units = products.filter((p) => p.price !== null && baseSku(p.sku).toUpperCase() === want);
  if (!units.length) return null;
  // Cheapest unit first (they're normally the same price), photo preferred.
  units.sort((a, b) => a.price! - b.price! || b.images.length - a.images.length);
  return { product: units[0], left: units.length, skus: units.map((u) => u.sku) };
}

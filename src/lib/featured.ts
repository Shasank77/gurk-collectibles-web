import { baseSku, unitsOf, type Product } from "@/lib/catalogue";

export { baseSku };

export type FeaturedDeal = { product: Product; left: number; skus: string[] };

/**
 * The promoted item on the home and shop pages: every unit of FEATURED (a base SKU, default "S003",
 * Surging Sparks booster box, 4 Dec 2026) that is still for sale. Set FEATURED to another SKU in
 * Cloudflare to promote something else, or "none" to hide the section. Hidden when nothing is left.
 */
export function featuredDeal(products: Product[], env: Record<string, string | undefined> = process.env): FeaturedDeal | null {
  const want = (env.FEATURED ?? "S003").trim().toUpperCase();
  if (!want || want === "NONE") return null;
  // Listings are grouped (one per price/condition), so count every unit across them.
  const listings = products.filter((p) => p.price !== null && baseSku(p.sku).toUpperCase() === want);
  if (!listings.length) return null;
  // Cheapest listing first (normally there's just one), photo preferred.
  listings.sort((a, b) => a.price! - b.price! || b.images.length - a.images.length);
  const skus = listings.flatMap(unitsOf);
  return { product: listings[0], left: skus.length, skus };
}

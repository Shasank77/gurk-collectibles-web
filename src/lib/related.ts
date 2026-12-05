import { categoryOf, type Product } from "@/lib/catalogue";
import { baseSku } from "@/lib/featured";

/**
 * "You might also like" for a product page: same set first, then same category at a similar price
 * (0.4x to 2.5x), excluding other units of the same item. Priced items with a picture come first.
 */
export function relatedProducts(p: Product, all: Product[], n = 4): Product[] {
  const base = baseSku(p.sku);
  const cat = categoryOf(p);
  const price = p.price ?? 0;
  const candidates = all.filter((x) => baseSku(x.sku) !== base && x.price !== null);
  const score = (x: Product) => {
    let s = 0;
    if (p.set && x.set === p.set) s += 4;
    if (categoryOf(x) === cat) s += 2;
    if (price && x.price! >= price * 0.4 && x.price! <= price * 2.5) s += 2;
    if (x.images.length) s += 1;
    return s;
  };
  const seen = new Set<string>();
  return candidates
    .map((x) => ({ x, s: score(x) }))
    .filter(({ s }) => s >= 3)
    .sort((a, b) => b.s - a.s || Math.abs((a.x.price ?? 0) - price) - Math.abs((b.x.price ?? 0) - price))
    .map(({ x }) => x)
    .filter((x) => {
      // One unit per item (S033, S033-2 … show once).
      const k = baseSku(x.sku);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, n);
}

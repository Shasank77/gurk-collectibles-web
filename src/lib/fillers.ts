import { baseSku, unitsOf, type Product } from "@/lib/catalogue";

export type Filler = { sku: string; name: string; price: number; image?: string; slug: string };

/**
 * Items that would take the cart over the free-postage line: priced at or just above the gap (up to $20 or
 * half the gap more, whichever is larger), cheapest first, skipping anything already in the cart.
 */
export function shippingFillers(products: Product[], gap: number, inCart: string[], slugOf: (p: Product) => string, n = 3): Filler[] {
  if (!(gap > 0)) return [];
  const taken = new Set(inCart.map((s) => baseSku(s).toUpperCase()));
  const ceiling = gap + Math.max(20, gap / 2);
  return products
    .filter((p) => p.price !== null && p.price >= gap && p.price <= ceiling && !taken.has(baseSku(p.sku).toUpperCase()))
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0) || a.name.localeCompare(b.name))
    .slice(0, n)
    .map((p) => ({
      sku: unitsOf(p)[0],
      name: [p.name, p.number].filter(Boolean).join(" "),
      price: p.price as number,
      image: p.images[0],
      slug: slugOf(p),
    }));
}

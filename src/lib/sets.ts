import { categoryOf, type Product } from "@/lib/catalogue";

/** URL slug for a set name: "SV: 151" -> "sv-151", "Team Rocket (Japanese)" stays readable. */
export function setSlug(set: string): string {
  return set
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export type SetEntry = { set: string; slug: string; count: number; japanese: boolean; image?: string };

/**
 * Every Pokémon set with something in stock (coins and lots left out), most items first. Takes listings from
 * getProducts (units already grouped, so each item counts once). Used for the /sets directory and set pages, so every card is two clicks from the home page.
 */
export function setDirectory(products: Product[]): SetEntry[] {
  const by = new Map<string, Product[]>();
  for (const p of products) {
    const c = categoryOf(p);
    if (!p.set || c === "coins" || c === "lots") continue;
    const list = by.get(p.set) ?? [];
    list.push(p);
    by.set(p.set, list);
  }
  return [...by]
    .map(([set, list]) => ({
      set,
      slug: setSlug(set),
      count: list.length,
      japanese: list.every((p) => p.language === "Japanese"),
      image: list.find((p) => p.images.length && !p.stockImage)?.images[0] ?? list.find((p) => p.images.length)?.images[0],
    }))
    .sort((a, b) => b.count - a.count || a.set.localeCompare(b.set));
}

/** Listings in the set with this slug. */
export function productsInSet(products: Product[], slug: string): Product[] {
  return products.filter((p) => p.set && setSlug(p.set) === slug);
}

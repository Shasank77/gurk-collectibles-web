import raw from "@/data/products.json";

/**
 * Phase 1 reads a JSON file shaped like the Google Sheet tracker (SKU, item, type,
 * condition). Phase 2 replaces getProducts() with a sync from the Sheet, which stays master.
 */
export type Product = {
  sku: string;
  name: string;
  set: string;
  number?: string;
  rarity?: string;
  type: "Pokémon card" | "Pokémon sealed" | string;
  condition: string;
  language: "English" | "Japanese" | string;
  /** GST-inclusive AUD price. */
  price: number;
  quantity: number;
  images?: string[];
};

export type CategorySlug = "singles" | "graded" | "sealed" | "japanese" | "lots";

export const categories: { slug: CategorySlug; name: string; blurb: string }[] = [
  { slug: "singles", name: "Singles", blurb: "Raw cards, photographed front and back." },
  { slug: "graded", name: "Graded", blurb: "PSA, CGC and BGS slabs with label close-ups." },
  { slug: "sealed", name: "Sealed", blurb: "Booster boxes, Elite Trainer Boxes and collections." },
  { slug: "japanese", name: "Japanese", blurb: "Japanese singles and sealed product." },
  { slug: "lots", name: "Lots & bundles", blurb: "Great-value bundles of cards under $20." },
];

const GRADERS = /\b(PSA|CGC|BGS|Beckett|TAG|ACE)\b/i;

export function categoryOf(p: Product): CategorySlug {
  if (/lot|bundle/i.test(p.type)) return "lots";
  if (p.language === "Japanese") return "japanese";
  if (/sealed/i.test(p.type)) return "sealed";
  if (GRADERS.test(p.condition)) return "graded";
  return "singles";
}

export function slugOf(p: Product): string {
  const base = [p.name, p.set, p.number].filter(Boolean).join(" ");
  const words = base
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${words}-${p.sku.toLowerCase()}`;
}

/** Listing title per rulebook L1: set, name, number, rarity, language, grade. */
export function titleOf(p: Product): string {
  return [p.name, p.number, p.rarity, p.language === "English" ? null : p.language]
    .filter(Boolean)
    .join(" · ");
}

const products = (raw as Product[]).filter((p) => p.quantity > 0);

export function getProducts(): Product[] {
  return [...products].sort((a, b) => b.price - a.price);
}

export function getProductsIn(slug: CategorySlug): Product[] {
  return getProducts().filter((p) => categoryOf(p) === slug);
}

export function getProductBySlug(slug: string): Product | undefined {
  return products.find((p) => slugOf(p) === slug);
}

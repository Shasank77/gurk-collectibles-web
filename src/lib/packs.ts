import type { Product } from "@/lib/catalogue";
import { categoryOf } from "@/lib/catalogue";

/**
 * How many booster packs an English sealed product holds, from its name. Only the standard boxes whose
 * pack count doesn't vary: booster box 36, Elite Trainer Box 9, booster bundle 6, "N-pack" blisters N.
 * Anything else (Japanese boxes, Pokémon Center ETBs, half boxes, cases, collection boxes) returns null,
 * so the site never shows a wrong per-pack price.
 */
export function packCount(p: Product): number | null {
  if (p.language !== "English") return null;
  if (categoryOf(p) !== "sealed") return null;
  const n = p.name;
  if (/pok[eé]mon center|\bpc\b|half|case|display|collection|tin\b/i.test(n)) return null;
  // Combined products ("Trainer Box and Booster Bundle", "Articuno, Zapdos & Tyranitar") hold a mix.
  if (/\band\b|&|\+|\bx\s?\d|\d\s?x\b/i.test(n)) return null;
  if (/booster box/i.test(n)) return 36;
  if (/elite trainer box|\betb\b/i.test(n)) return 9;
  if (/booster bundle/i.test(n)) return 6;
  const blister = n.match(/\b([1-9])\s*-?\s*pack\s+blister/i);
  if (blister) return Number(blister[1]);
  return null;
}

/** "About $12.47 a pack" figure, or null when the pack count isn't known. */
export function pricePerPack(p: Product): { packs: number; each: number } | null {
  const packs = packCount(p);
  if (!packs || p.price === null || p.price <= 0) return null;
  return { packs, each: Math.round((p.price / packs) * 100) / 100 };
}

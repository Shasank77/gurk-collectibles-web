import { categoryOf, type Product } from "@/lib/catalogue";

const EBAY_TITLE_MAX = 80;

/** Pokémon spelt without the accent, as most eBay buyers search for it. */
const plain = (s: string) => s.replace(/é/g, "e").replace(/É/g, "E");

/**
 * An eBay title of at most 80 characters: brand, name, number, set, then rarity and condition while they fit.
 * Parts that don't fit are dropped whole, never cut mid-word.
 */
export function ebayTitle(p: Product): string {
  const cat = categoryOf(p);
  const brand = cat === "coins" ? "" : /pok[eé]mon/i.test(p.name) ? "" : "Pokemon";
  const lang = p.language === "Japanese" && !/\bJP\b|japanese/i.test(p.name) ? "Japanese" : "";
  const name = plain(p.name.replace(/\s*\(JP\)\s*/i, " ").trim());
  const parts = [
    brand,
    lang,
    name,
    p.number ?? "",
    p.set && !name.includes(p.set) ? p.set : "",
    p.rarity ?? "",
    p.condition,
  ]
    .map((s) => plain(s).trim())
    .filter((s) => s && !/not stated/i.test(s));
  let title = "";
  for (const part of parts) {
    const next = title ? `${title} ${part}` : part;
    if (title.toLowerCase().includes(part.toLowerCase())) continue;
    if (next.length <= EBAY_TITLE_MAX) title = next;
  }
  return title;
}

/** A plain-text eBay description: what it is, the shop's own description, and the item's code. No prices. */
export function ebayDescription(p: Product): string {
  const facts = [
    ["Item", plain(p.name)],
    ["Set", p.set],
    ["Number", p.number ?? ""],
    ["Rarity", p.rarity ?? ""],
    ["Condition", /not stated/i.test(p.condition) ? "" : p.condition],
    ["Language", categoryOf(p) === "coins" ? "" : p.language],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`);
  const photos = !p.images.length
    ? null
    : p.stockImage
      ? "The picture is an official image. Message me for photos of this exact item."
      : "Photos are of the exact item you will receive.";
  return [
    ...facts,
    "",
    p.description.trim(),
    p.description.trim() ? "" : null,
    photos,
    "Posted from NSW with Australia Post.",
    "",
    `Ref: ${p.sku}`,
  ]
    .filter((l) => l !== null)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

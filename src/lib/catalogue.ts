import { isKept, isSold } from "@/lib/inventory/metrics";
import type { InventoryRow } from "@/lib/inventory/parse";
import { forgetInventory, loadInventory } from "@/lib/inventory/source";
import { site } from "@/lib/site";
import { purgeShopPages } from "@/lib/edgeCache";
import { bestSale, salePrice, sydneyDay, type Sale } from "@/lib/sales";

/**
 * Public catalogue, built from the Inventory Sheet (the master record). Only safe fields leave
 * here: never cost, profit, comps or notes.
 */
export type Product = {
  sku: string;
  name: string;
  set: string;
  number?: string;
  rarity?: string;
  type: string;
  condition: string;
  language: "English" | "Japanese";
  /** GST-inclusive AUD price, or null when not priced yet (shown as "make an offer"). */
  price: number | null;
  images: string[];
  /** Public description from the Sheet's Description column (may be empty). */
  description: string;
  /** The Sheet's Listed date (YYYY-MM-DD), when it has one. Used for "Newest" sorting. */
  listed?: string;
  /** True when the only image is an official stock scan, not a photo of this exact item. */
  stockImage: boolean;
  /**
   * Every unit for sale under this listing (the Sheet keeps one row per unit: S003, S003-2, ...).
   * Set on grouped listings; a single row is just [sku].
   */
  units?: string[];
  /** Set while a sale covers the item: `price` is then the sale price and this is the normal list price. */
  wasPrice?: number;
  sale?: { name: string; percent: number; ends: string };
};

/** SKU without the unit suffix, e.g. "S003-2" -> "S003". */
export const baseSku = (sku: string) => sku.replace(/-\d+$/, "");

export const unitsOf = (p: Product): string[] => p.units ?? [p.sku];

/**
 * One listing per item: units of the same base SKU with the same price and condition become one product with
 * `units`, shown as "3 available". The listing uses a unit with photos if any, else the base SKU.
 * Keeps the input order (the first unit's position).
 */
export function groupUnits(products: Product[]): Product[] {
  const groups = new Map<string, Product[]>();
  for (const p of products) {
    const key = [baseSku(p.sku).toUpperCase(), p.price ?? "", p.condition].join("|");
    const g = groups.get(key);
    if (g) g.push(p);
    else groups.set(key, [p]);
  }
  return [...groups.values()].map((g) => {
    const units = g.map((u) => u.sku).sort((a, b) => a.length - b.length || a.localeCompare(b, undefined, { numeric: true }));
    const lead = g.find((u) => u.images.length && !u.stockImage) ?? g.find((u) => u.sku === units[0]) ?? g[0];
    return { ...lead, units };
  });
}

export type CategorySlug = "singles" | "graded" | "sealed" | "japanese" | "coins" | "lots";

/**
 * Longer intro shown under each category heading (helps search, and answers buyers' first questions).
 * "{free}" becomes the free-postage threshold. Facts here must match /shipping.
 */
export const categoryIntros: Partial<Record<CategorySlug, string>> = {
  singles:
    "Raw Pokémon singles from a small Australian shop in Grafton, NSW: modern Scarlet & Violet Illustration Rares and Special Illustration Rares, promos and older holos. Most cards are photographed front and back so you see the exact copy you'll get, and where we use an official image the listing says so. Prices are in AUD and include GST. Cards under $20 go by letter in a penny sleeve and rigid top loader, orders over $20 are tracked, and postage is free over ${free}. Dispatched within 2 business days.",
  graded:
    "PSA, CGC and other graded Pokémon slabs, sent Australia-wide from Grafton, NSW. The grade is on every listing, and where we have our own photos you'll see the front, the back and a close-up of the label so you can check the certificate number before you buy. Orders over $100 go tracked with signature on delivery and Extra Cover at no extra cost, and postage is free over ${free}.",
  sealed:
    "Factory-sealed Pokémon TCG product: booster boxes, Elite Trainer Boxes, booster bundles, tins, blisters and premium collections, from sets like 151, Surging Sparks, Prismatic Evolutions, Destined Rivals and Ascended Heroes. Everything is sent sealed and tracked, priced in AUD with GST included, and dispatched within 2 business days. Postage is free over ${free}.",
  japanese:
    "Japanese Pokémon cards and sealed product, already in Australia so there's no wait for overseas shipping. Look for Pokémon Card 151 Master Ball reverse holos and Art Rares, Terastal Festival ex Special Art Rares, graded Japanese cards and vintage Team Rocket, Gym and Neo era holos. Many collectors prefer Japanese cards for their print quality. Prices are in AUD with GST included.",
};

export const categories: { slug: CategorySlug; name: string; blurb: string }[] = [
  { slug: "singles", name: "Singles", blurb: "Raw cards, condition described honestly." },
  { slug: "graded", name: "Graded", blurb: "PSA, CGC and BGS slabs, real photos available on request." },
  { slug: "sealed", name: "Sealed", blurb: "Booster boxes, Elite Trainer Boxes and collections." },
  { slug: "japanese", name: "Japanese", blurb: "Japanese singles and sealed product." },
  { slug: "coins", name: "Coins", blurb: "Australian commemorative, carded and proof coins." },
  { slug: "lots", name: "Lots & bundles", blurb: "Great-value bundles of cards under $20." },
];

const GRADERS = /\b(PSA|CGC|BGS|Beckett|TAG|ACE)\b/i;
const PUBLIC_STATUSES = new Set(["in stock", "listed"]);

export function categoryOf(p: Product): CategorySlug {
  if (/lot|bundle/i.test(p.type)) return "lots";
  if (/coin|banknote/i.test(p.type)) return "coins";
  if (p.language === "Japanese") return "japanese";
  if (/sealed/i.test(p.type)) return "sealed";
  if (GRADERS.test(p.condition)) return "graded";
  return "singles";
}

/**
 * Splits a Collectr-style name, e.g. "Baxcalibur (Paldea Evolved, Illustration Rare • 210/193)"
 * or "Paldea Evolved Elite Trainer Box (Paldea Evolved)", into its parts.
 */
/**
 * Categories shown on the site but sold through eBay only (no cart). Default none: since 4 Dec 2026 the
 * owner sells everything, coins included, on the site. Set EBAY_ONLY_CATEGORIES in Cloudflare to change it, e.g. "none" to sell coins on the site again.
 */
export function sellsOnSite(p: Product, env: Record<string, string | undefined> = process.env): boolean {
  const list = (env.EBAY_ONLY_CATEGORIES ?? "none").toLowerCase().split(/[\s,]+/).filter(Boolean);
  return !list.includes(categoryOf(p));
}

export function splitItemName(item: string) {
  let name = item.trim();
  let language: Product["language"] = "English";
  if (/\(JP\)|\bjapanese\b/i.test(name)) language = "Japanese";
  name = name.replace(/\s*\(JP\)\s*/gi, " ").replace(/\s+/g, " ").trim();

  const m = name.match(/^(.*\S)\s*\(([^()]*)\)$/);
  if (!m) return { name, set: "", language };
  const [, head, inner] = m;
  const [setPart, detail] = inner.split(/,\s*(?=[^,]*•)/);
  const [rarity, number] = detail ? detail.split("•").map((x) => x.trim()) : [undefined, undefined];
  const set = setPart.replace(/\(Japanese\)/i, "").trim();
  return { name: head.trim(), set: set === "Miscellaneous Cards & Products" ? "" : set, rarity, number, language };
}

/** Own photos first (up to 5). With none, the official stock scan if the Sheet has one. */
function imagesOf(r: InventoryRow): { images: string[]; stockImage: boolean } {
  const photos = (r.photos ?? "").split(/[\s,]+/).filter((u) => /^https:\/\//.test(u)).slice(0, 5);
  if (photos.length) return { images: photos, stockImage: false };
  const stock = (r.stockImage ?? "").trim();
  return /^https:\/\//.test(stock) ? { images: [stock], stockImage: true } : { images: [], stockImage: false };
}

export function toProduct(r: InventoryRow): Product {
  const parts = splitItemName(r.item);
  return {
    sku: r.sku,
    name: parts.name,
    set: parts.set,
    rarity: parts.rarity || undefined,
    number: parts.number || undefined,
    language: parts.language,
    type: r.type,
    condition: r.condition.replace(/\s*•\s*/g, ", "),
    price: r.listPrice,
    ...imagesOf(r),
    description: r.description ?? "",
    ...(r.listedDate && { listed: r.listedDate }),
  };
}

/** The item at its sale price when a running sale covers it (see lib/sales). */
export function withSale(p: Product, sales: Sale[], today: string = sydneyDay()): Product {
  if (p.price === null || p.price <= 0 || !sales.length) return p;
  const s = bestSale(sales, p.sku, categoryOf(p), today);
  if (!s) return p;
  return { ...p, price: salePrice(p.price, s.percent), wasPrice: p.price, sale: { name: s.name, percent: s.percent, ends: s.ends } };
}

export const isPublic = (r: InventoryRow) =>
  PUBLIC_STATUSES.has(r.status.toLowerCase()) && !isSold(r) && !isKept(r);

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

/**
 * Image alt text per rulebook L1: Year + Set + Name + Number/Theme + Grade/Condition, then which
 * photo it is (front, back, label). Year only when the item name carries one (coins, dated promos).
 */
export function altOf(p: Product, view?: string): string {
  const year = p.name.match(/\b(19[5-9]\d|20[0-4]\d)\b/)?.[1];
  const name = year ? p.name.replace(year, "").replace(/\s+/g, " ").trim() : p.name;
  const base = [year, p.set, name, p.number, p.condition].filter(Boolean).join(" ");
  return view ? `${base}, ${view}` : base;
}

/**
 * What each photo shows, by position (owner's photo order: front first, then back). Graded slabs
 * get a label close-up third; anything after is a detail shot. Stock images are the card front.
 */
export function photoLabels(p: Product): string[] {
  if (p.stockImage) return ["front (official image)"];
  // Japanese slabs sit in the Japanese category, so check the grade itself.
  const graded = GRADERS.test(p.condition);
  return p.images.map((_, i) =>
    i === 0 ? "front" : i === 1 ? "back" : i === 2 && graded ? "grading label" : `detail ${i - (graded ? 2 : 1)}`,
  );
}

/** Listing title per rulebook L1: name, number, rarity, language. */
export function titleOf(p: Product): string {
  return [p.name, p.number, p.rarity, p.language === "English" ? null : p.language].filter(Boolean).join(" · ");
}

/** Search link for the item in our eBay store (where buying happens until checkout opens). */
export function ebayLinkOf(p: Product): string {
  const q = new URLSearchParams({ _ssn: "gurkcollectibles", _nkw: [p.name, p.number].filter(Boolean).join(" ") });
  return `https://www.ebay.com.au/sch/i.html?${q}`;
}

/** Highest price first, unpriced items after, by name. */
function sortProducts(a: Product, b: Product) {
  return (b.price ?? -1) - (a.price ?? -1) || a.name.localeCompare(b.name);
}

const TTL_MS = 5 * 60 * 1000;
export type SoldProduct = Product & { soldOn?: string };
let cache: { at: number; products: Product[]; sales: Sale[]; sold: SoldProduct[] } | null = null;

/** Every public unit (one per Sheet row), cached for 5 minutes per worker so the Sheet isn't hit on every page view. */
async function getUnits(): Promise<Product[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.products;
  const inv = await loadInventory();
  const today = sydneyDay();
  const products = inv.rows.filter(isPublic).map((r) => withSale(toProduct(r), inv.sales, today)).sort(sortProducts);
  // Sold items keep a page (old links, Google, shared posts) that points buyers to similar cards in stock.
  const sold = inv.rows
    .filter((r) => isSold(r) && !isKept(r) && r.status.toLowerCase() !== "removed")
    .map((r) => ({ ...toProduct(r), ...(r.soldDate && { soldOn: r.soldDate }) }));
  cache = { at: Date.now(), products, sales: inv.sales, sold };
  return products;
}

/** Sales from the Sheet's Sales tab (cached with the catalogue). */
export async function getSales(): Promise<Sale[]> {
  await getUnits();
  return cache?.sales ?? [];
}

/** Public listings: one per item, with all its units for sale (see groupUnits). */
export async function getProducts(): Promise<Product[]> {
  return groupUnits(await getUnits());
}

/** Call after a change to the Sheet so the shop shows it straight away. */
export function clearCatalogueCache() {
  cache = null;
  forgetInventory();
  // Also drop the cached home and shop pages (product pages refresh within 5 minutes).
  void purgeShopPages(site.url, categories.map((c) => c.slug));
}

export async function getProductsIn(slug: CategorySlug): Promise<Product[]> {
  return (await getProducts()).filter((p) => categoryOf(p) === slug);
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  // Any unit's address works (old links, Google) and shows the whole listing.
  const unit = (await getUnits()).find((p) => slugOf(p) === slug);
  return unit && (await getProducts()).find((p) => unitsOf(p).includes(unit.sku));
}

/** A sold item by its old address (any unit), for the "this one's sold" page. */
export async function getSoldBySlug(slug: string): Promise<Product | undefined> {
  await getUnits();
  return cache?.sold.find((p) => slugOf(p) === slug);
}

/**
 * The item (in stock or sold) whose SKU ends this address. A product's address is built from its name, so
 * correcting a name in the Sheet changes it: this lets old links and Google results find the new address.
 */
export async function getBySkuInSlug(slug: string): Promise<Product | undefined> {
  const units = await getUnits();
  const s = slug.toLowerCase();
  // Longest SKU first, so "...-s006-2" finds S006-2 and never S006.
  return [...units, ...(cache?.sold ?? [])]
    .sort((a, b) => b.sku.length - a.sku.length)
    .find((p) => s.endsWith(`-${p.sku.toLowerCase()}`));
}

/**
 * Items sold in the last `days` days (site or eBay), newest first, one per name. Public facts only: the name and
 * the day it sold, never the price paid. Shows visitors that stock really moves.
 */
export function recentlySold(sold: SoldProduct[], today: string, days = 30, n = 8): SoldProduct[] {
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const seen = new Set<string>();
  return sold
    .filter((p) => p.soldOn && p.soldOn >= since && p.soldOn <= today)
    .sort((a, b) => b.soldOn!.localeCompare(a.soldOn!))
    .filter((p) => {
      const key = titleOf(p).toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, n);
}

export async function getRecentlySold(): Promise<SoldProduct[]> {
  await getUnits();
  return recentlySold(cache?.sold ?? [], sydneyDay());
}

export const productUrl = (p: Product) => `${site.url}/product/${slugOf(p)}`;

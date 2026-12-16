import type { Product } from "@/lib/catalogue";
import { conditionGroup, fromSlug, condSlug, type CardCondition } from "@/lib/conditions";

/** Shop filters from the URL: ?q=charizard&sort=price-asc&min=20&max=50&lang=jp&page=2 */
export type Browse = { q: string; sort: Sort; min: number | null; max: number | null; page: number; cond?: CardCondition | null; lang?: Lang | null; set?: string };
export type Lang = Product["language"];

/** Language filter in the URL: ?lang=en or ?lang=jp. */
export const LANGS: { lang: Lang; slug: string; label: string }[] = [
  { lang: "English", slug: "en", label: "English" },
  { lang: "Japanese", slug: "jp", label: "Japanese" },
];
const langFromSlug = (v: string | undefined): Lang | null => LANGS.find((l) => l.slug === v?.toLowerCase())?.lang ?? null;
const langSlug = (l: Lang) => LANGS.find((x) => x.lang === l)!.slug;
export type Sort = "price-desc" | "price-asc" | "name";

export const PAGE_SIZE = 48;

/** Gift price bands shown as quick links. */
export const priceBands: { label: string; min: number | null; max: number | null }[] = [
  { label: "Stocking fillers under $20", min: null, max: 20 },
  { label: "Under $50", min: null, max: 50 },
  { label: "$50 to $100", min: 50, max: 100 },
  { label: "$100 and up", min: 100, max: null },
];

const num = (v: string | undefined) => {
  if (v === undefined || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function parseBrowse(sp: Record<string, string | string[] | undefined>): Browse {
  const one = (k: string) => {
    const v = sp[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const sort = one("sort");
  return {
    q: (one("q") ?? "").trim().slice(0, 80),
    sort: sort === "price-asc" || sort === "name" ? sort : "price-desc",
    min: num(one("min")),
    max: num(one("max")),
    page: Math.max(1, Math.floor(num(one("page")) ?? 1)),
    cond: fromSlug(one("cond")),
    lang: langFromSlug(one("lang")),
    set: (one("set") ?? "").trim().slice(0, 80),
  };
}

const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Every word must match the name, set, number, rarity, condition or language ("jp" finds Japanese items). Unpriced items drop out of price filters. */
export function filterProducts(products: Product[], b: Browse): Product[] {
  const words = fold(b.q).split(/\s+/).filter(Boolean);
  const out = products.filter((p) => {
    if (words.length) {
      const hay = fold([p.name, p.set, p.number, p.rarity, p.condition, p.type, p.sku, p.language === "Japanese" ? "Japanese JP" : null].filter(Boolean).join(" "));
      if (!words.every((w) => hay.includes(w))) return false;
    }
    if (b.cond && conditionGroup(p.condition) !== b.cond) return false;
    // The language chips are for Pokémon, so coins drop out of both.
    if (b.set && p.set !== b.set) return false;
    if (b.lang && (p.language !== b.lang || /coin|banknote/i.test(p.type))) return false;
    if (b.min !== null && (p.price === null || p.price < b.min)) return false;
    if (b.max !== null && (p.price === null || p.price >= b.max)) return false;
    return true;
  });
  const byPrice = (dir: 1 | -1) => (a: Product, c: Product) =>
    a.price === null ? 1 : c.price === null ? -1 : dir * (a.price - c.price) || a.name.localeCompare(c.name);
  if (b.sort === "price-asc") return out.sort(byPrice(1));
  if (b.sort === "name") return out.sort((a, c) => a.name.localeCompare(c.name));
  return out.sort(byPrice(-1));
}

export function paginate<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pages };
}

/** "Show more": page N shows everything up to page N, so the list grows in place instead of jumping to a new page. */
export function showUpTo<T>(items: T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { items: items.slice(0, current * size), page: current, pages, left: Math.max(0, items.length - current * size) };
}

/** Sets with at least `min` items, most items first, for the "Set" picker. */
export function setsOf(products: Product[], min = 2): { set: string; count: number }[] {
  const n = new Map<string, number>();
  for (const p of products) if (p.set) n.set(p.set, (n.get(p.set) ?? 0) + 1);
  return [...n].filter(([, c]) => c >= min).map(([set, count]) => ({ set, count })).sort((a, b) => b.count - a.count || a.set.localeCompare(b.set));
}

/** A shop URL with these filters (empty values left out). */
export function browseHref(base: string, b: Partial<Browse>): string {
  const sp = new URLSearchParams();
  if (b.q) sp.set("q", b.q);
  if (b.sort && b.sort !== "price-desc") sp.set("sort", b.sort);
  if (b.min !== null && b.min !== undefined) sp.set("min", String(b.min));
  if (b.max !== null && b.max !== undefined) sp.set("max", String(b.max));
  if (b.cond) sp.set("cond", condSlug(b.cond));
  if (b.lang) sp.set("lang", langSlug(b.lang));
  if (b.set) sp.set("set", b.set);
  if (b.page && b.page > 1) sp.set("page", String(b.page));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

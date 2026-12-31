import type { Product } from "@/lib/catalogue";
import { conditionGroup, fromSlug, condSlug, parseGraded, type CardCondition } from "@/lib/conditions";

/** Shop filters from the URL: ?q=charizard&sort=price-asc&min=20&max=50&lang=jp&grade=psa-10&page=2 */
export type Browse = {
  q: string;
  sort: Sort;
  min: number | null;
  max: number | null;
  page: number;
  cond?: CardCondition | null;
  lang?: Lang | null;
  set?: string;
  /** A slab grade such as "PSA 10" or "CGC 9.5" (see gradeOf). */
  grade?: string | null;
  /** Only items a sale has cut the price of (?sale=1). */
  sale?: boolean;
};
export type Lang = Product["language"];

/** Language filter in the URL: ?lang=en or ?lang=jp. */
export const LANGS: { lang: Lang; slug: string; label: string }[] = [
  { lang: "English", slug: "en", label: "English" },
  { lang: "Japanese", slug: "jp", label: "Japanese" },
];
const langFromSlug = (v: string | undefined): Lang | null => LANGS.find((l) => l.slug === v?.toLowerCase())?.lang ?? null;
const langSlug = (l: Lang) => LANGS.find((x) => x.lang === l)!.slug;
export type Sort = "price-desc" | "price-asc" | "newest" | "set" | "name" | "saving";

/** The sort menu, in order. The first is the default. */
export const SORTS: { sort: Sort; label: string }[] = [
  { sort: "price-desc", label: "Price: high to low" },
  { sort: "price-asc", label: "Price: low to high" },
  { sort: "newest", label: "Newest first" },
  { sort: "set", label: "Set A to Z" },
  { sort: "name", label: "Name A to Z" },
  { sort: "saving", label: "Biggest saving" },
];

/** Dollars a sale takes off, 0 when the item isn't on sale. */
export const savingOf = (p: Pick<Product, "price" | "wasPrice">) =>
  p.price !== null && p.wasPrice !== undefined ? Math.max(0, p.wasPrice - p.price) : 0;

/** "PSA 10", "CGC 9.5", or null for raw cards, sealed product and coins. */
export function gradeOf(p: Pick<Product, "condition">): string | null {
  const g = parseGraded(p.condition);
  return g && g.grade ? `${g.company} ${g.grade}` : null;
}

const gradeSlug = (g: string) => g.toLowerCase().replace(/\s+/g, "-");
const gradeFromSlug = (v: string | undefined): string | null => {
  const m = (v ?? "").trim().toLowerCase().match(/^(psa|cgc|bgs|tag|ace|sgc)-(\d{1,2}(?:\.5)?)$/);
  return m ? `${m[1].toUpperCase()} ${m[2]}` : null;
};

/** Grades in stock, best first within each company (PSA, then CGC, then the rest), for the grade chips. */
export function gradesOf(products: Product[]): { grade: string; count: number }[] {
  const n = new Map<string, number>();
  for (const p of products) {
    const g = gradeOf(p);
    if (g) n.set(g, (n.get(g) ?? 0) + 1);
  }
  const rank = (c: string) => (c === "PSA" ? 0 : c === "CGC" ? 1 : 2);
  return [...n]
    .map(([grade, count]) => ({ grade, count }))
    .sort((a, b) => {
      const [ca, ga] = a.grade.split(" ");
      const [cb, gb] = b.grade.split(" ");
      return rank(ca) - rank(cb) || ca.localeCompare(cb) || Number(gb) - Number(ga);
    });
}

export const PAGE_SIZE = 48;

/** Gift price bands shown as quick links. */
export const priceBands: { label: string; min: number | null; max: number | null }[] = [
  { label: "Under $20", min: null, max: 20 },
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
  const sort = SORTS.find((x) => x.sort === one("sort"))?.sort ?? "price-desc";
  return {
    q: (one("q") ?? "").trim().slice(0, 80),
    sort,
    min: num(one("min")),
    max: num(one("max")),
    page: Math.max(1, Math.floor(num(one("page")) ?? 1)),
    cond: fromSlug(one("cond")),
    lang: langFromSlug(one("lang")),
    set: (one("set") ?? "").trim().slice(0, 80),
    grade: gradeFromSlug(one("grade")),
    sale: one("sale") === "1",
  };
}

/** A search or filter is on (sorting alone doesn't count). */
export const isNarrowed = (b: Browse): boolean =>
  !!(b.q || b.set || b.cond || b.lang || b.grade || b.sale || b.page > 1) || b.min !== null || b.max !== null;

const fold = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** SKU number for "Newest" when the Sheet has no Listed date: P128 was added after P127. */
const skuNumber = (sku: string) => Number(sku.match(/\d+/)?.[0] ?? 0);

/**
 * Collector shorthand people type into search, and what it means in our listing names. A word matches when it,
 * or any of its meanings, appears ("etb" finds "Elite Trainer Box", "sir" finds "Special Illustration Rare").
 */
const SHORTHAND: Record<string, string[]> = {
  etb: ["elite trainer box"],
  bb: ["booster box"],
  upc: ["ultra premium collection"],
  spc: ["super premium collection"],
  pc: ["pokemon center"],
  sir: ["special illustration rare"],
  sar: ["special art rare"],
  ir: ["illustration rare"],
  ar: ["art rare"],
  fa: ["full art"],
  hr: ["hyper rare"],
  ur: ["ultra rare"],
  alt: ["alternate art", "alt art"],
};

/** The ways one search word can match: itself, its shorthand meanings, and "psa10" as "psa 10". */
export function wordForms(word: string): string[] {
  const w = word.replace(/^#/, "");
  const grade = w.match(/^(psa|cgc|bgs|tag|ace)(\d+(?:\.\d)?)$/);
  return [w, ...(SHORTHAND[w] ?? []), ...(grade ? [`${grade[1]} ${grade[2]}`] : [])];
}

/**
 * Every word must match the name, set, card number ("4/165" or "#4/165" finds 004/165), rarity, condition or
 * language ("jp" finds Japanese items), with collector shorthand (see SHORTHAND). Unpriced items drop out of price filters.
 */
export function filterProducts(products: Product[], b: Browse): Product[] {
  const words = fold(b.q).split(/\s+/).filter(Boolean);
  const out = products.filter((p) => {
    if (words.length) {
      const hay = fold(
        [p.name, p.set, p.number, p.rarity, p.condition, p.type, p.sku, p.language === "Japanese" ? "Japanese JP" : null]
          .filter(Boolean)
          .join(" "),
      );
      if (!words.every((w) => wordForms(w).some((f) => hay.includes(f)))) return false;
    }
    if (b.grade && gradeOf(p) !== b.grade) return false;
    if (b.sale && savingOf(p) <= 0) return false;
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
  // Biggest saving: largest dollar cut first, then the rest high to low.
  if (b.sort === "saving") return out.sort((a, c) => savingOf(c) - savingOf(a) || byPrice(-1)(a, c));
  // Newest: by Listed date when the Sheet has one, then by SKU number (higher = added later).
  if (b.sort === "newest")
    return out.sort((a, c) => (c.listed ?? "").localeCompare(a.listed ?? "") || skuNumber(c.sku) - skuNumber(a.sku) || a.sku.localeCompare(c.sku));
  // Set A to Z: items with no set last, then card number order inside each set.
  if (b.sort === "set")
    return out.sort(
      (a, c) =>
        Number(!a.set) - Number(!c.set) ||
        a.set.localeCompare(c.set) ||
        (a.number ?? "").localeCompare(c.number ?? "", undefined, { numeric: true }) ||
        a.name.localeCompare(c.name),
    );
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
  if (b.grade) sp.set("grade", gradeSlug(b.grade));
  if (b.sale) sp.set("sale", "1");
  if (b.page && b.page > 1) sp.set("page", String(b.page));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

/** Edit distance between two short words (typos: "charzard" -> "charizard" is 1). */
export function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/**
 * "Did you mean …?" for a search that found nothing: each misspelt word is swapped for the closest word in our
 * listing names and sets (1 typo for short words, 2 for longer ones). Returns the corrected search only when it
 * finds something, else null.
 */
export function didYouMean(products: Product[], q: string): string | null {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 5) return null;
  const vocab = new Map<string, number>();
  for (const p of products) {
    for (const w of fold(`${p.name} ${p.set}`).split(/[^a-z0-9]+/)) if (w.length >= 3) vocab.set(w, (vocab.get(w) ?? 0) + 1);
  }
  let changed = false;
  const fixed = words.map((w) => {
    if (w.length < 4 || /\d/.test(w) || [...vocab.keys()].some((v) => v.includes(w))) return w;
    const limit = w.length <= 5 ? 1 : 2;
    let best: string | null = null;
    let bestD = limit + 1;
    for (const [v, n] of vocab) {
      if (Math.abs(v.length - w.length) > limit) continue;
      const d = editDistance(w, v);
      if (d < bestD || (d === bestD && best !== null && n > (vocab.get(best) ?? 0))) [best, bestD] = [v, d];
    }
    if (best === null) return w;
    changed = true;
    return best;
  });
  if (!changed) return null;
  const suggestion = fixed.join(" ");
  return filterProducts(products, { ...parseBrowse({}), q: suggestion }).length ? suggestion : null;
}

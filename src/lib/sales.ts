/**
 * Sales: percentage off for a date range, on the whole shop, some categories or some items.
 *
 * They live in the Sheet's "Sales" tab (one row per sale, editable there or in /admin/sales):
 *   Name | % off | Applies to | Except | Starts | Ends
 * "Applies to" and "Except" are comma-separated: "all", category names or slugs (Sealed, singles, ...) and/or SKUs.
 * A SKU covers every unit of the item (S003 also covers S003-2). Dates are Sydney days, both inclusive; a blank
 * start means "now" and a blank end means "until removed". When two sales cover an item, the bigger discount wins.
 */

export const SALE_CATEGORIES = [
  { slug: "singles", name: "Singles" },
  { slug: "graded", name: "Graded" },
  { slug: "sealed", name: "Sealed" },
  { slug: "japanese", name: "Japanese" },
  { slug: "coins", name: "Coins" },
  { slug: "lots", name: "Lots & bundles" },
] as const;

export type Sale = {
  name: string;
  /** Whole or decimal percent, 1 to 90. */
  percent: number;
  all: boolean;
  categories: string[];
  skus: string[];
  except: string[];
  /** yyyy-mm-dd (Sydney), or "" for no limit. */
  starts: string;
  ends: string;
};

export const SALES_HEADER = ["Name", "% off", "Applies to", "Except", "Starts", "Ends"];

const base = (sku: string) => sku.trim().toUpperCase().replace(/-\d+$/, "");

function categorySlug(token: string): string | null {
  const t = token.trim().toLowerCase();
  const c = SALE_CATEGORIES.find((c) => c.slug === t || c.name.toLowerCase() === t || `${c.slug}s` === t);
  return c ? c.slug : null;
}

const SKU = /^[A-Z]\d{2,}(-\d+)?$/i;

/** "all, Sealed, P055" -> parts. Unknown words are ignored. */
export function parseTargets(text: string) {
  const out = { all: false, categories: [] as string[], skus: [] as string[] };
  for (const raw of String(text ?? "").split(/[,;\n]+/)) {
    const t = raw.trim();
    if (!t) continue;
    if (/^(all|everything|whole shop)$/i.test(t)) out.all = true;
    else if (categorySlug(t)) out.categories.push(categorySlug(t)!);
    else if (SKU.test(t)) out.skus.push(base(t));
  }
  return out;
}

export function targetsText(s: Pick<Sale, "all" | "categories" | "skus">): string {
  const names = s.categories.map((slug) => SALE_CATEGORIES.find((c) => c.slug === slug)?.name ?? slug);
  return [...(s.all ? ["All"] : []), ...names, ...s.skus].join(", ");
}

/** Accepts yyyy-mm-dd, d/m/yyyy (Sheet display) or a Date; anything else is "". */
export function toDay(v: unknown): string {
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  const s = String(v ?? "").trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
}

/** Rows of the Sales tab (header first) -> sales. Rows without a name or a valid percent are skipped. */
export function parseSales(values: unknown[][] | undefined): Sale[] {
  if (!values?.length) return [];
  const rows = /name/i.test(String(values[0]?.[0] ?? "")) ? values.slice(1) : values;
  const out: Sale[] = [];
  for (const r of rows) {
    const name = String(r[0] ?? "").trim();
    const percent = Number(String(r[1] ?? "").replace(/[%\s]/g, ""));
    if (!name || !Number.isFinite(percent) || percent <= 0 || percent > 90) continue;
    const t = parseTargets(String(r[2] ?? ""));
    const ex = parseTargets(String(r[3] ?? ""));
    out.push({ name, percent, ...t, except: [...ex.categories, ...ex.skus], starts: toDay(r[4]), ends: toDay(r[5]) });
  }
  return out;
}

export function salesToRows(sales: Sale[]): (string | number)[][] {
  return [
    SALES_HEADER,
    ...sales.map((s) => [s.name, s.percent, targetsText(s), s.except.map((e) => SALE_CATEGORIES.find((c) => c.slug === e)?.name ?? e).join(", "), s.starts, s.ends]),
  ];
}

/** Today in Sydney as yyyy-mm-dd. */
export function sydneyDay(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
}

export type SaleState = "scheduled" | "running" | "ended";

export function saleState(s: Sale, today: string): SaleState {
  if (s.starts && today < s.starts) return "scheduled";
  if (s.ends && today > s.ends) return "ended";
  return "running";
}

export function saleCovers(s: Sale, sku: string, category: string): boolean {
  const b = base(sku);
  if (s.except.includes(b) || s.except.includes(category)) return false;
  return s.all || s.categories.includes(category) || s.skus.includes(b);
}

/** The running sale with the biggest discount for this item, if any. */
export function bestSale(sales: Sale[], sku: string, category: string, today: string): Sale | undefined {
  return sales
    .filter((s) => saleState(s, today) === "running" && saleCovers(s, sku, category))
    .sort((a, b) => b.percent - a.percent)[0];
}

/** Price after the discount, to the cent (GST-inclusive like the list price). */
export const salePrice = (price: number, percent: number) => Math.round(price * (100 - percent)) / 100;

/** What a sale knocks off a cart: the sum of (normal price - sale price) over the lines that are on sale. */
export function cartSaving(lines: { price: number; was?: number }[]): number {
  const cents = lines.reduce((sum, l) => sum + (l.was !== undefined && l.was > l.price ? Math.round((l.was - l.price) * 100) : 0), 0);
  return cents / 100;
}

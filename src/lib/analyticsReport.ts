import type { D1Like } from "@/lib/analytics";

/** What /admin/visitors shows for a date range (Sydney days, inclusive). */
export type Report = {
  from: string;
  to: string;
  days: number;
  visits: number;
  pageViews: number;
  /** Distinct visits that did each step, so the funnel compares like with like. */
  funnel: { viewedProduct: number; saved: number; addedToCart: number; startedCheckout: number };
  saves: number;
  cartAdds: number;
  checkouts: number;
  daily: { day: string; visits: number; views: number }[];
  products: { sku: string; viewers: number; views: number; saves: number; carts: number }[];
  sources: { source: string; visits: number }[];
  devices: { device: string; visits: number }[];
  landing: { path: string; visits: number }[];
  searches: { q: string; n: number }[];
};

type Num = number | null | undefined;
const n = (v: Num) => Number(v ?? 0);

/** Sydney day strings for the last `days` days ending `today`. */
export function rangeDays(today: string, days: number): string[] {
  const end = new Date(`${today}T12:00:00Z`);
  return Array.from({ length: days }, (_, i) => new Date(end.getTime() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

export async function loadReport(db: D1Like, today: string, days: number): Promise<Report> {
  const all = rangeDays(today, days);
  const from = all[0];
  const to = all[all.length - 1];
  const q = <T>(sql: string) =>
    db
      .prepare(sql)
      .bind(from, to)
      .all<T>()
      .then((r) => r.results);
  const W = "day BETWEEN ? AND ?";
  const [tot, steps, daily, products, sources, devices, landing, searches] = await Promise.all([
    q<{ type: string; n: Num }>(`SELECT type, COUNT(*) AS n FROM events WHERE ${W} GROUP BY type`),
    q<{ visits: Num; viewed: Num; saved: Num; carted: Num; checkout: Num }>(
      `SELECT COUNT(DISTINCT visitor) AS visits,
        COUNT(DISTINCT CASE WHEN type = 'view' AND sku != '' THEN visitor END) AS viewed,
        COUNT(DISTINCT CASE WHEN type = 'save' THEN visitor END) AS saved,
        COUNT(DISTINCT CASE WHEN type = 'cart_add' THEN visitor END) AS carted,
        COUNT(DISTINCT CASE WHEN type = 'checkout' THEN visitor END) AS checkout
       FROM events WHERE ${W}`,
    ),
    q<{ day: string; visits: Num; views: Num }>(
      `SELECT day, COUNT(DISTINCT visitor) AS visits, SUM(type = 'view') AS views FROM events WHERE ${W} GROUP BY day`,
    ),
    q<{ sku: string; viewers: Num; views: Num; saves: Num; carts: Num }>(
      `SELECT sku, COUNT(DISTINCT CASE WHEN type = 'view' THEN visitor END) AS viewers, SUM(type = 'view') AS views,
        SUM(type = 'save') AS saves, SUM(type = 'cart_add') AS carts
       FROM events WHERE ${W} AND sku != '' GROUP BY sku ORDER BY viewers DESC, carts DESC, saves DESC LIMIT 30`,
    ),
    q<{ source: string; visits: Num }>(
      `SELECT source, COUNT(DISTINCT visitor) AS visits FROM events WHERE ${W} AND source != '' GROUP BY source ORDER BY visits DESC LIMIT 12`,
    ),
    q<{ device: string; visits: Num }>(
      `SELECT device, COUNT(DISTINCT visitor) AS visits FROM events WHERE ${W} GROUP BY device ORDER BY visits DESC`,
    ),
    q<{ path: string; visits: Num }>(
      `SELECT path, COUNT(DISTINCT visitor) AS visits FROM events WHERE ${W} AND source != '' GROUP BY path ORDER BY visits DESC LIMIT 10`,
    ),
    q<{ q: string; n: Num }>(
      `SELECT q, COUNT(DISTINCT visitor) AS n FROM events WHERE ${W} AND q != '' GROUP BY q ORDER BY n DESC LIMIT 15`,
    ),
  ]);
  const count = (t: string) => n(tot.find((r) => r.type === t)?.n);
  const s = steps[0];
  const byDay = new Map(daily.map((d) => [d.day, d]));
  return {
    from,
    to,
    days,
    visits: n(s?.visits),
    pageViews: count("view"),
    funnel: { viewedProduct: n(s?.viewed), saved: n(s?.saved), addedToCart: n(s?.carted), startedCheckout: n(s?.checkout) },
    saves: count("save"),
    cartAdds: count("cart_add"),
    checkouts: count("checkout"),
    daily: all.map((day) => ({ day, visits: n(byDay.get(day)?.visits), views: n(byDay.get(day)?.views) })),
    products: products.map((p) => ({ sku: p.sku, viewers: n(p.viewers), views: n(p.views), saves: n(p.saves), carts: n(p.carts) })),
    sources: sources.map((r) => ({ source: r.source, visits: n(r.visits) })),
    devices: devices.map((r) => ({ device: r.device, visits: n(r.visits) })),
    landing: landing.map((r) => ({ path: r.path, visits: n(r.visits) })),
    searches: searches.map((r) => ({ q: r.q, n: n(r.n) })),
  };
}

/** Typical small online shop: about 2 in 100 visits buy, and about 1 in 15 adds something to the cart. */
export const TYPICAL_CONVERSION = 0.02;
export const TYPICAL_CART_RATE = 0.06;
/** Below this many visits in the range there isn't enough traffic to judge the products. */
export const MIN_VISITS_TO_JUDGE = 150;

export type Verdict = { kind: "no-data" | "traffic" | "products" | "checkout" | "healthy"; title: string; detail: string };

/**
 * A plain-English answer to "is it the products or the traffic?". Rough rules of thumb, not science:
 * too few visits -> traffic; plenty of visits but few add to cart -> products/prices/photos; carts but no
 * checkouts -> postage/trust/checkout; otherwise the funnel is fine and more traffic means more sales.
 */
export function verdict(r: Pick<Report, "visits" | "days" | "funnel">, orders: number): Verdict {
  const perDay = r.visits / Math.max(1, r.days);
  if (r.visits === 0) {
    return { kind: "no-data", title: "No visits counted yet", detail: "Counting starts once this update is live. Check back in a few days." };
  }
  const cartRate = r.funnel.addedToCart / r.visits;
  const daysPerSale = perDay > 0 ? Math.round(1 / (perDay * TYPICAL_CONVERSION)) : 0;
  if (r.visits < MIN_VISITS_TO_JUDGE) {
    return {
      kind: "traffic",
      title: "Mostly a traffic problem (so far)",
      detail: `About ${perDay < 10 ? perDay.toFixed(1) : Math.round(perDay)} visits a day. Shops usually sell to about 2 in 100 visits, so at this rate expect roughly one sale every ${daysPerSale} days. Get more people to the site (Instagram, eBay packing slips, Google) before judging the products. You need about ${MIN_VISITS_TO_JUDGE} visits to tell.`,
    };
  }
  if (cartRate < TYPICAL_CART_RATE / 2) {
    return {
      kind: "products",
      title: "Visitors come, but few add to cart",
      detail: `${pct(cartRate)} of visits added something (typical is about ${pct(TYPICAL_CART_RATE)}). Look at prices against eBay sold prices, photos (stock images), and whether the most-viewed items below are in stock.`,
    };
  }
  if (r.funnel.addedToCart >= 5 && r.funnel.startedCheckout / r.funnel.addedToCart < 0.3) {
    return {
      kind: "checkout",
      title: "Carts get filled but not checked out",
      detail: "People add items but stop before paying. Usual causes: postage cost appears late, trust (reviews, ABN, returns), or price shopping on eBay.",
    };
  }
  return {
    kind: "healthy",
    title: orders ? "The shop converts: more traffic means more sales" : "People are interested: keep pushing traffic",
    detail: `${pct(cartRate)} of visits added to cart and ${r.funnel.startedCheckout} started checkout. The funnel looks normal, so the biggest lever is more visitors.`,
  };
}

export const pct = (x: number) => `${x > 0 && x < 0.01 ? (x * 100).toFixed(1) : Math.round(x * 100)}%`;

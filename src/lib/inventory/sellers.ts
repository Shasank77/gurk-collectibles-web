import { ebayFee } from "@/lib/inventory/fees";
import { isKept, isRemoved, isSold } from "@/lib/inventory/metrics";
import type { InventoryRow } from "@/lib/inventory/parse";
import type { Order } from "@/lib/orderLabels";

const cents = (n: number) => Math.round(n * 100) / 100;
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** A row sold through the website (the webhook notes "Website order cs_..."). */
export const isWebsiteSale = (r: InventoryRow) => isSold(r) && /website order/i.test(r.notes);

export type SellerLine = {
  type: string;
  sold: number;
  sales: number;
  /** Average days from listed to sold, where both dates are in the Sheet; null when none are. */
  avgDays: number | null;
  left: number;
  /** Share of the type's lines that have sold (0 to 1). */
  sellThrough: number;
};

/** Best and slowest sellers by type: what sold, for how much, how fast, and how much is left. Best first. */
export function sellersByType(rows: InventoryRow[]): SellerLine[] {
  const by = new Map<string, { sold: number; sales: number; daySum: number; dayCount: number; left: number }>();
  for (const r of rows) {
    if (isRemoved(r) || isKept(r)) continue;
    const type = r.type.trim() || "Other";
    const t = by.get(type) ?? { sold: 0, sales: 0, daySum: 0, dayCount: 0, left: 0 };
    if (isSold(r)) {
      t.sold += 1;
      t.sales += r.soldPrice ?? 0;
      if (r.listedDate && r.soldDate) {
        const d = days(r.listedDate, r.soldDate);
        if (d >= 0) {
          t.daySum += d;
          t.dayCount += 1;
        }
      }
    } else t.left += 1;
    by.set(type, t);
  }
  return [...by.entries()]
    .map(([type, t]) => ({
      type,
      sold: t.sold,
      sales: cents(t.sales),
      avgDays: t.dayCount ? Math.round(t.daySum / t.dayCount) : null,
      left: t.left,
      sellThrough: t.sold / (t.sold + t.left),
    }))
    .sort((a, b) => b.sales - a.sales || b.sold - a.sold);
}

/** Stripe's standard rate for Australian cards (1.7% + 30c). An estimate: international and Amex cards cost more. */
export const STRIPE_FEE_RATE = 0.017;
export const STRIPE_FEE_FIXED = 0.3;
export const stripeFee = (price: number) => cents(price * STRIPE_FEE_RATE + STRIPE_FEE_FIXED);

/** What you keep from one sale on the site and on eBay, before cost and postage. */
export function keepAt(price: number) {
  const site = cents(price - stripeFee(price));
  const ebay = cents(price - ebayFee(price));
  return { price, site, ebay, extra: cents(site - ebay) };
}

/** Website sales so far, and how much more they kept than the same sales would have on eBay. */
export function siteVsEbay(rows: InventoryRow[]) {
  const sales = rows.filter(isWebsiteSale).map((r) => keepAt(r.soldPrice ?? 0));
  return {
    lines: sales.length,
    sales: cents(sales.reduce((a, s) => a + s.price, 0)),
    extra: cents(sales.reduce((a, s) => a + s.extra, 0)),
  };
}

export type RefundLine = {
  ref: string;
  id: string;
  month: string;
  refunded: number;
  full: boolean;
  stillSold: string[];
  overCount: number;
};

/**
 * Refunds and cancellations from Stripe, and how much of each is still counted as a sale in the Sheet. A refunded
 * order's rows count as sold until they go back to Listed (their notes hold the order's checkout id), so that part,
 * capped at what the rows sold for, comes off the sales figure.
 */
export function refunds(
  orders: Pick<Order, "id" | "ref" | "created" | "refunded" | "total" | "test">[],
  rows: InventoryRow[],
) {
  const lines: RefundLine[] = orders
    .filter((o) => !o.test && o.refunded > 0)
    .map((o) => {
      const sold = rows.filter((r) => isSold(r) && r.notes.includes(o.id));
      const soldValue = sold.reduce((a, r) => a + (r.soldPrice ?? 0), 0);
      return {
        ref: o.ref,
        id: o.id,
        month: new Date(o.created).toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }).slice(0, 7),
        refunded: o.refunded,
        full: o.refunded >= o.total - 0.005,
        stillSold: sold.map((r) => r.sku),
        overCount: cents(Math.min(o.refunded, soldValue)),
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month));
  return {
    lines,
    total: cents(lines.reduce((a, l) => a + l.refunded, 0)),
    overCount: cents(lines.reduce((a, l) => a + l.overCount, 0)),
  };
}

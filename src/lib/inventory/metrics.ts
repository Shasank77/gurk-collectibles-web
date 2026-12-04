import { ebayFee, ebayTakeHome, gstIn, profitAfterGst } from "./fees";
import type { InventoryRow } from "./parse";
import { DAILY_LISTING_COUNT, LOT_THRESHOLD, SELL_DOWN_PLAN } from "./plan";

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;

export const isSold = (r: InventoryRow) => r.status.toLowerCase() === "sold" || r.soldPrice !== null;
/** Rule S4: personal-collection stock is marked "Keep (PC)" and is never suggested for sale. */
export const isKept = (r: InventoryRow) => /keep/i.test(r.status) || /keep \(pc\)/i.test(r.notes);
/** Taken off the website without deleting the row (wrong entry, damaged, gifted). Not counted as stock. */
export const isRemoved = (r: InventoryRow) => r.status.toLowerCase() === "removed";
export const isCoin = (r: InventoryRow) => /coin|banknote/i.test(r.type);

/** Fees for a sold row: the Sheet's value if entered, else the eBay formula. */
export function feesFor(r: InventoryRow): number {
  return r.fees ?? (r.soldPrice !== null ? ebayFee(r.soldPrice) : 0);
}

export type Totals = {
  stockLines: number;
  stockValue: number;
  stockCost: number;
  soldLines: number;
  sales: number;
  fees: number;
  postage: number;
  gstOnSales: number;
  profit: number;
  /** Sold lines where cost is blank, so profit overstates (cost counted as $0). */
  soldMissingCost: number;
  sellThrough: number;
};

export function totals(rows: InventoryRow[]): Totals {
  const stock = rows.filter((r) => !isSold(r) && !isRemoved(r));
  const sold = rows.filter((r) => isSold(r) && r.soldPrice !== null);
  const profits = sold.map((r) => profitAfterGst(r.soldPrice!, feesFor(r), r.postage ?? 0, r.cost ?? 0));
  return {
    stockLines: stock.length,
    stockValue: sum(stock.map((r) => r.marketValue ?? r.listPrice ?? 0)),
    stockCost: sum(stock.map((r) => r.cost ?? 0)),
    soldLines: sold.length,
    sales: sum(sold.map((r) => r.soldPrice!)),
    fees: sum(sold.map(feesFor)),
    postage: sum(sold.map((r) => r.postage ?? 0)),
    gstOnSales: sum(sold.map((r) => gstIn(r.soldPrice!))),
    profit: sum(profits),
    soldMissingCost: sold.filter((r) => r.cost === null).length,
    sellThrough: rows.length ? sold.length / rows.length : 0,
  };
}

export type TypeBreakdown = Totals & { type: string };

export function byType(rows: InventoryRow[]): TypeBreakdown[] {
  const groups = new Map<string, InventoryRow[]>();
  for (const r of rows) {
    const key = r.type || "Other";
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups.entries()]
    .map(([type, rs]) => ({ type, ...totals(rs) }))
    .sort((a, b) => b.stockValue - a.stockValue);
}

export type MonthProgress = { month: string; target: number; sales: number; soldLines: number };

/** Sales by sold-date month against the sell-down plan. */
export function salesVsPlan(rows: InventoryRow[]): MonthProgress[] {
  return SELL_DOWN_PLAN.map(({ month, target }) => {
    const sold = rows.filter((r) => r.soldPrice !== null && r.soldDate?.startsWith(month));
    return { month, target, sales: sum(sold.map((r) => r.soldPrice!)), soldLines: sold.length };
  });
}

export type ListingPick = {
  row: InventoryRow;
  price: number;
  fee: number;
  gst: number;
  takeHome: number;
};

/**
 * Rule L4: today's items to list. Highest-value "In stock" items first (coins included until gone),
 * skipping personal-collection stock and anything under the lot threshold (rule S5).
 */
export function todaysPicks(rows: InventoryRow[], count = DAILY_LISTING_COUNT): ListingPick[] {
  return rows
    .filter((r) => r.status.toLowerCase() === "in stock" && !isKept(r))
    .map((r) => ({ r, price: r.listPrice ?? r.marketValue ?? 0 }))
    .filter(({ price }) => price >= LOT_THRESHOLD)
    .sort((a, b) => b.price - a.price)
    .slice(0, count)
    .map(({ r, price }) => {
      const rounded = Math.round(price);
      return { row: r, price: rounded, fee: ebayFee(rounded), gst: gstIn(rounded), takeHome: ebayTakeHome(rounded) };
    });
}

/** Count and value of "In stock" items under the lot threshold, to bundle (rule S5). */
export function lotCandidates(rows: InventoryRow[]) {
  const small = rows.filter(
    (r) => r.status.toLowerCase() === "in stock" && !isKept(r) && (r.listPrice ?? r.marketValue ?? 0) < LOT_THRESHOLD,
  );
  return { lines: small.length, value: sum(small.map((r) => r.listPrice ?? r.marketValue ?? 0)) };
}

/** Coins still unsold (rule S2: exit coins by end of Feb 2027). */
export function coinsLeft(rows: InventoryRow[]) {
  const left = rows.filter((r) => isCoin(r) && !isSold(r) && !isRemoved(r));
  return { lines: left.length, value: sum(left.map((r) => r.marketValue ?? r.listPrice ?? 0)) };
}

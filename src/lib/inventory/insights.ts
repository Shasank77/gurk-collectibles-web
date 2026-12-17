/** Extra dashboard numbers from the Inventory Sheet: PC total, price gaps, profit by month, coin countdown. */
import { profitAfterGst } from "./fees";
import { feesFor, isCoin, isKept, isRemoved, isSold } from "./metrics";
import type { InventoryRow } from "./parse";

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100;
const valueOf = (r: InventoryRow) => r.marketValue ?? r.listPrice ?? 0;

/** Your personal collection (Keep (PC)), kept apart from stock (idea 20). */
export function personalCollection(rows: InventoryRow[]) {
  const pc = rows.filter((r) => isKept(r) && !isSold(r) && !isRemoved(r));
  return { lines: pc.length, value: sum(pc.map(valueOf)), cost: sum(pc.map((r) => r.cost ?? 0)) };
}

export type PriceGap = { row: InventoryRow; gap: number };

/**
 * Unsold items with both a list price and a market value, by how far the list price sits above market (idea 26).
 * The pricing rule puts list at market + 10%, so anything well over that is the first to look at.
 */
export function priceGaps(rows: InventoryRow[]): PriceGap[] {
  return rows
    .filter((r) => !isSold(r) && !isRemoved(r) && !isKept(r) && r.listPrice !== null && r.marketValue)
    .map((row) => ({ row, gap: row.listPrice! / row.marketValue! - 1 }))
    .sort((a, b) => b.gap - a.gap);
}

export type MonthProfit = { month: string; lines: number; sales: number; website: number; other: number; fees: number; profit: number; missingCost: number };

/** Website orders write "Website order cs_..." in the row's notes when they sell; everything else is eBay or direct. */
export const soldOnWebsite = (r: InventoryRow) => /website order/i.test(r.notes);

/** Sales, the website/other split and profit after real fees, per sold-date month, newest first (ideas 28 and 30). */
export function profitByMonth(rows: InventoryRow[], months = 6): MonthProfit[] {
  const sold = rows.filter((r) => isSold(r) && r.soldPrice !== null && r.soldDate);
  const byMonth = new Map<string, InventoryRow[]>();
  for (const r of sold) {
    const m = r.soldDate!.slice(0, 7);
    byMonth.set(m, [...(byMonth.get(m) ?? []), r]);
  }
  return [...byMonth.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, months)
    .map(([month, rs]) => ({
      month,
      lines: rs.length,
      sales: sum(rs.map((r) => r.soldPrice!)),
      website: sum(rs.filter(soldOnWebsite).map((r) => r.soldPrice!)),
      other: sum(rs.filter((r) => !soldOnWebsite(r)).map((r) => r.soldPrice!)),
      fees: sum(rs.map(feesFor)),
      profit: sum(rs.map((r) => profitAfterGst(r.soldPrice!, feesFor(r), r.postage ?? 0, r.cost ?? 0))),
      missingCost: rs.filter((r) => r.cost === null).length,
    }));
}

/** How the coin exit is going (idea 47): share of coin value sold so far and days to the deadline. */
export function coinCountdown(rows: InventoryRow[], today: string, deadline: string) {
  const coins = rows.filter((r) => isCoin(r) && !isRemoved(r));
  const sold = coins.filter(isSold);
  const left = coins.filter((r) => !isSold(r));
  const soldValue = sum(sold.map((r) => r.soldPrice ?? valueOf(r)));
  const leftValue = sum(left.map(valueOf));
  const total = soldValue + leftValue;
  return {
    soldLines: sold.length,
    leftLines: left.length,
    leftValue,
    share: total ? soldValue / total : 0,
    daysLeft: Math.max(0, Math.round((Date.parse(deadline) - Date.parse(today)) / 86_400_000)),
  };
}

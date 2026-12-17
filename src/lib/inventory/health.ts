/** Stock that needs attention: rows missing what profit or the website needs, and stock that has sat listed too long. */
import { ebayFee } from "./fees";
import { isKept, isRemoved, isSold } from "./metrics";
import type { InventoryRow } from "./parse";

export type Issue = "no cost" | "no list price" | "no photo" | "no image at all";

const hasPhoto = (r: InventoryRow) => /https:\/\//.test(r.photos);
const hasStockImage = (r: InventoryRow) => /^https:\/\//.test(r.stockImage.trim());
const inStock = (r: InventoryRow) => !isSold(r) && !isRemoved(r) && !isKept(r);

export function issuesOf(r: InventoryRow): Issue[] {
  const out: Issue[] = [];
  if (r.cost === null) out.push("no cost");
  if (r.listPrice === null) out.push("no list price");
  if (!hasPhoto(r)) out.push(hasStockImage(r) ? "no photo" : "no image at all");
  return out;
}

export type FixList = { counts: Record<Issue, number>; rows: { row: InventoryRow; issues: Issue[] }[] };

/**
 * Unsold, non-PC rows with something missing. Rows that hurt selling come first (no image, no price), then by value.
 * Sold rows with no cost are counted separately because they make profit too high.
 */
export function needsFixing(rows: InventoryRow[]): FixList & { soldNoCost: number } {
  const counts: Record<Issue, number> = { "no cost": 0, "no list price": 0, "no photo": 0, "no image at all": 0 };
  const list = rows
    .filter(inStock)
    .map((row) => ({ row, issues: issuesOf(row) }))
    .filter((x) => x.issues.length);
  for (const x of list) for (const i of x.issues) counts[i]++;
  const weight = (x: { issues: Issue[] }) => (x.issues.includes("no image at all") ? 2 : 0) + (x.issues.includes("no list price") ? 1 : 0);
  const value = (r: InventoryRow) => r.listPrice ?? r.marketValue ?? 0;
  list.sort((a, b) => weight(b) - weight(a) || value(b.row) - value(a.row));
  return { counts, rows: list, soldNoCost: rows.filter((r) => isSold(r) && r.cost === null).length };
}

const DAY = 86_400_000;

/** Whole days from a yyyy-mm-dd date to `today` (yyyy-mm-dd), both read as Sydney days. */
export const daysSince = (date: string, today: string) => Math.round((Date.parse(today) - Date.parse(date)) / DAY);

export type AgedRow = { row: InventoryRow; days: number; bucket: 30 | 60 | 90 };

/** In stock or Listed rows (not PC) listed 30+ days ago, oldest first. Rows with no listed date can't be aged. */
export function agedStock(rows: InventoryRow[], today: string): { aged: AgedRow[]; noDate: number } {
  const open = rows.filter((r) => inStock(r) && /^(listed|in stock)$/i.test(r.status));
  const aged = open
    .filter((r) => r.listedDate)
    .map((row) => {
      const days = daysSince(row.listedDate!, today);
      return { row, days, bucket: (days >= 90 ? 90 : days >= 60 ? 60 : 30) as AgedRow["bucket"] };
    })
    .filter((x) => x.days >= 30)
    .sort((a, b) => b.days - a.days);
  return { aged, noDate: open.filter((r) => !r.listedDate).length };
}

/** 10% off, then down to the next .99 (pricing rule: prices end in .99). Never below $0.99. */
export function dropTenPercent(price: number): number {
  const target = price * 0.9;
  let p = Math.floor(target) + 0.99;
  if (p > target + 1e-9) p -= 1;
  return Math.max(Math.round(p * 100) / 100, 0.99);
}

/** True when a price wouldn't cover the item's cost plus the eBay fee (only when cost is known). */
export const belowCost = (price: number, cost: number | null) => cost !== null && price < cost + ebayFee(price);

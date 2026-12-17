import { baseSku } from "@/lib/catalogue";
import { roundUp99 } from "@/lib/cardLookup";
import { isRemoved, isSold } from "@/lib/inventory/metrics";
import type { InventoryRow } from "@/lib/inventory/parse";

/** Most Sheet writes one press makes. Each is one Apps Script call, and a Worker request can only make so many. */
export const MAX_BULK_WRITES = 40;

/**
 * A money box's value: "" means clear it (null), "$1,234.5" means 1234.5, anything else is invalid (undefined).
 */
export function parseMoney(v: FormDataEntryValue | null): number | null | undefined {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
}

export const sameMoney = (a: number | null, b: number | null) =>
  a === null || b === null ? a === b : Math.abs(a - b) < 0.005;

/**
 * A list price moved by pct percent, ending in .99: up to the next .99 when raising, down to the .99 at or below the
 * target when lowering. Never below 0.99.
 */
export function pctPrice(price: number, pct: number): number {
  const target = price * (1 + pct / 100);
  if (pct >= 0) return roundUp99(target);
  let p = Math.floor(target) + 0.99;
  if (p > target + 1e-9) p -= 1;
  return Math.max(Math.round(p * 100) / 100, 0.99);
}

/**
 * The row and every other unsold unit of the same item (SKU-2, -3) at the same price and condition. The website shows
 * these as one listing, so a price change goes to all of them.
 */
export function unitsWithPrice(rows: InventoryRow[], row: InventoryRow): InventoryRow[] {
  const base = baseSku(row.sku).toUpperCase();
  return rows.filter(
    (r) =>
      baseSku(r.sku).toUpperCase() === base &&
      r.condition === row.condition &&
      sameMoney(r.listPrice, row.listPrice) &&
      !isSold(r) &&
      !isRemoved(r),
  );
}

/** Which status changes a bulk button may make, so a Reserved (in someone's checkout), Sold or PC row is never touched. */
export const BULK_STATUS: Record<"listed" | "instock" | "remove", { to: "Listed" | "In stock" | "Removed"; from: string[] }> = {
  listed: { to: "Listed", from: ["in stock"] },
  instock: { to: "In stock", from: ["listed", "removed"] },
  remove: { to: "Removed", from: ["in stock", "listed"] },
};

export const canMove = (r: InventoryRow, op: keyof typeof BULK_STATUS) =>
  BULK_STATUS[op].from.includes(r.status.trim().toLowerCase()) && !isSold(r);

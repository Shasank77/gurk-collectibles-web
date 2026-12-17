import { baseSku } from "@/lib/catalogue";
import { roundUp99 } from "@/lib/cardLookup";
import { ebayFee } from "@/lib/inventory/fees";
import { isKept, isRemoved, isSold } from "@/lib/inventory/metrics";
import type { InventoryRow } from "@/lib/inventory/parse";

export type RepriceLine = {
  sku: string;
  item: string;
  condition: string;
  units: number;
  listPrice: number;
  marketValue: number;
  target: number;
  change: number;
  /** The new price would not cover cost plus the eBay fee. */
  belowCost: boolean;
  compsChecked: string;
};

/**
 * What the pricing rule (list = market value + markup, rounded up to .99) would set each unsold item to, next to its
 * list price now. Read only: it shows the gap and changes nothing. Unit rows of one item at one price count once.
 * Changes under `minChange` dollars are left out as noise.
 */
export function repricePreview(rows: InventoryRow[], markup: number, minChange = 1): RepriceLine[] {
  const groups = new Map<string, RepriceLine>();
  for (const r of rows) {
    if (isSold(r) || isRemoved(r) || isKept(r)) continue;
    if (!r.listPrice || !r.marketValue || r.listPrice <= 0 || r.marketValue <= 0) continue;
    const key = `${baseSku(r.sku)}|${r.condition}|${r.listPrice}`;
    const seen = groups.get(key);
    if (seen) {
      seen.units += 1;
      continue;
    }
    const target = roundUp99(r.marketValue * (1 + markup));
    const change = Math.round((target - r.listPrice) * 100) / 100;
    groups.set(key, {
      sku: baseSku(r.sku),
      item: r.item,
      condition: r.condition,
      units: 1,
      listPrice: r.listPrice,
      marketValue: r.marketValue,
      target,
      change,
      belowCost: r.cost !== null && r.cost > 0 && target < r.cost + ebayFee(target),
      compsChecked: r.compsChecked ?? "",
    });
  }
  return [...groups.values()]
    .filter((l) => Math.abs(l.change) >= minChange)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}

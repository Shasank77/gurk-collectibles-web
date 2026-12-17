import sample from "@/data/inventory.sample.json";
import { parseInventory, type InventoryRow } from "./parse";
import { parseSales, type Sale } from "@/lib/sales";

/** `sales` comes from the Sheet's "Sales" tab (empty with an older Apps Script or no tab). */
export type Inventory = { rows: InventoryRow[]; sales: Sale[]; updatedAt: string; source: "sheet" | "sample" };

type Payload = { updatedAt?: string; values: unknown[][]; sales?: unknown[][] };

/** Last live read in this Worker, so quick repeat reads (the cart drawer) don't each call the Sheet. */
let last: { at: number; inv: Inventory } | null = null;

/**
 * Reads the Inventory tab. Pass `maxAgeMs` to accept a read this Worker made within that time; without it the
 * Sheet is always read fresh (checkout and admin need that). With INVENTORY_SOURCE_URL and INVENTORY_TOKEN set, it calls the
 * Apps Script web app in scripts/apps-script (live Sheet). Without them it uses the bundled
 * sample, so local dev and CI work with no credentials.
 */
export async function loadInventory(opts: { maxAgeMs?: number } = {}): Promise<Inventory> {
  // Trim: a pasted secret often carries a trailing space or newline, which breaks the match.
  const url = process.env.INVENTORY_SOURCE_URL?.trim();
  const token = process.env.INVENTORY_TOKEN?.trim();
  if (!url || !token) {
    const s = sample as Payload;
    return { rows: parseInventory(s.values), sales: parseSales(s.sales), updatedAt: s.updatedAt ?? "", source: "sample" };
  }

  if (opts.maxAgeMs && last && Date.now() - last.at < opts.maxAgeMs) return last.inv;
  const res = await fetch(`${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`, {
    cache: "no-store",
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`Inventory sheet request failed: HTTP ${res.status}`);
  const body = (await res.json()) as Payload & { error?: string };
  if (body.error) throw new Error(`Inventory sheet: ${body.error}`);
  const inv: Inventory = { rows: parseInventory(body.values), sales: parseSales(body.sales), updatedAt: body.updatedAt ?? new Date().toISOString(), source: "sheet" };
  last = { at: Date.now(), inv };
  return inv;
}

/** Forget the last read (after a write, or in tests). */
export function forgetInventory() {
  last = null;
}

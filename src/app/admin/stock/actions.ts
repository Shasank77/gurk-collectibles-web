"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { baseSku, clearCatalogueCache } from "@/lib/catalogue";
import { dropTenPercent } from "@/lib/inventory/health";
import { isRemoved, isSold } from "@/lib/inventory/metrics";
import { loadInventory } from "@/lib/inventory/source";
import { writeSheet } from "@/lib/inventory/write";
import { formatAUD } from "@/lib/money";

const back = (msg: string) => redirect(`/admin/stock?msg=${encodeURIComponent(msg)}`);

/**
 * "Drop 10%" on an aged item: only runs when you press it. Lowers the list price in the Sheet for this row and every
 * other unsold unit of the same item at the same price and condition, so the website keeps showing them as one listing.
 * `was` is the price on the page you pressed; if the Sheet has changed since, nothing is changed.
 */
export async function dropPrice(form: FormData) {
  await requireAdmin();
  const sku = String(form.get("sku") ?? "").trim().toUpperCase();
  const was = Number(form.get("was"));
  let msg: string;
  try {
    const { rows } = await loadInventory();
    const row = rows.find((r) => r.sku.toUpperCase() === sku);
    if (!row || row.listPrice === null) throw new Error("item or its list price not found");
    if (Math.abs(row.listPrice - was) > 0.005) throw new Error(`the price is now ${formatAUD(row.listPrice)}, so nothing was changed. Refresh and try again`);
    const price = dropTenPercent(row.listPrice);
    const base = baseSku(row.sku).toUpperCase();
    const units = rows.filter(
      (r) =>
        baseSku(r.sku).toUpperCase() === base &&
        !isSold(r) &&
        !isRemoved(r) &&
        r.listPrice !== null &&
        Math.abs(r.listPrice - was) < 0.005 &&
        r.condition === row.condition,
    );
    await Promise.all(units.map((r) => writeSheet({ action: "update", sku: r.sku, listPrice: price })));
    clearCatalogueCache();
    msg = `${units.map((r) => r.sku).join(", ")}: ${formatAUD(was)} → ${formatAUD(price)}. If it's live on eBay, change the price there too.`;
  } catch (e) {
    msg = `${sku}: ${(e as Error).message}`;
  }
  back(msg);
}

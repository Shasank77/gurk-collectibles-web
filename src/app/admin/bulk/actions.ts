"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { clearCatalogueCache } from "@/lib/catalogue";
import {
  BULK_STATUS,
  MAX_BULK_WRITES,
  canMove,
  parseMoney,
  pctPrice,
  sameMoney,
  unitsWithPrice,
} from "@/lib/inventory/bulk";
import type { InventoryRow } from "@/lib/inventory/parse";
import { loadInventory } from "@/lib/inventory/source";
import { writeSheet, type UpdateListing } from "@/lib/inventory/write";

const go = (back: string, msg: string) => redirect(`${back}${back.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);

const backOf = (form: FormData) => {
  const b = String(form.get("back") ?? "");
  return b.startsWith("/admin/bulk") ? b : "/admin/bulk";
};

/** Sends the updates one by one, stops at MAX_BULK_WRITES, and says what happened. */
async function send(updates: UpdateListing[], skipped: string[]): Promise<string> {
  const todo = updates.slice(0, MAX_BULK_WRITES);
  const failed: string[] = [];
  let done = 0;
  for (const u of todo) {
    try {
      await writeSheet(u);
      done++;
    } catch (e) {
      failed.push(`${u.sku} (${(e as Error).message})`);
    }
  }
  if (done) clearCatalogueCache();
  const parts = [`Saved ${done} row${done === 1 ? "" : "s"}.`];
  if (updates.length > todo.length) parts.push(`${updates.length - todo.length} more not saved yet: press again.`);
  if (skipped.length) parts.push(`Skipped ${skipped.join(", ")}.`);
  if (failed.length) parts.push(`Failed: ${failed.join("; ")}.`);
  return parts.join(" ");
}

/**
 * The Bulk edit form. "Save changes" writes only the boxes you changed. Each changed row is checked against the Sheet
 * first, so a value someone changed since the page loaded is never overwritten. A list price change also goes to the
 * other unsold units of the same item at the same price. The status buttons act on the ticked rows only.
 */
export async function bulkEdit(form: FormData) {
  await requireAdmin();
  const back = backOf(form);
  const op = String(form.get("op") ?? "");
  const { rows } = await loadInventory();
  const bySku = new Map(rows.map((r) => [r.sku.toUpperCase(), r]));
  const skipped: string[] = [];

  if (op === "save") {
    const updates = new Map<string, UpdateListing>();
    const add = (sku: string, patch: Partial<UpdateListing>) =>
      updates.set(sku, { ...(updates.get(sku) ?? { action: "update", sku }), ...patch });
    for (const sku of form.getAll("row").map(String)) {
      const r = bySku.get(sku.toUpperCase());
      if (!r) continue;
      const fields: [keyof InventoryRow & ("cost" | "marketValue" | "listPrice"), string][] = [
        ["cost", "cost"],
        ["marketValue", "market"],
        ["listPrice", "list"],
      ];
      for (const [field, name] of fields) {
        const now = parseMoney(form.get(`${name}:${sku}`));
        const was = parseMoney(form.get(`was-${name}:${sku}`));
        if (was === undefined || now === undefined) {
          if (now === undefined) skipped.push(`${sku} (${name} isn't a number)`);
          continue;
        }
        if (sameMoney(now, was)) continue;
        if (!sameMoney(r[field], was)) {
          skipped.push(`${sku} (${name} changed in the Sheet since this page loaded)`);
          continue;
        }
        if (field === "listPrice") {
          for (const u of unitsWithPrice(rows, r)) add(u.sku, { listPrice: now });
        } else add(r.sku, { [field]: now });
      }
    }
    if (!updates.size) go(back, skipped.length ? `Nothing saved. Skipped ${skipped.join(", ")}.` : "Nothing changed.");
    go(back, await send([...updates.values()], skipped));
  }

  const picked = form.getAll("pick").map(String);
  if (!picked.length) go(back, "Tick at least one item first.");

  if (op === "reprice") {
    const pct = Number(String(form.get("pct") ?? "").replace("%", ""));
    if (!Number.isFinite(pct) || pct === 0 || pct < -90 || pct > 200) go(back, "Enter a percentage like -10 or 5.");
    redirect(`/admin/bulk/reprice?pct=${pct}&skus=${encodeURIComponent(picked.join(","))}`);
  }

  if (op === "listed" || op === "instock" || op === "remove") {
    const updates: UpdateListing[] = [];
    for (const sku of picked) {
      const r = bySku.get(sku.toUpperCase());
      if (r && canMove(r, op)) updates.push({ action: "update", sku: r.sku, status: BULK_STATUS[op].to });
      else skipped.push(`${sku} (${r ? r.status : "not found"})`);
    }
    go(back, await send(updates, skipped));
  }
  go(back, "Unknown button.");
}

/**
 * Confirms a reprice shown on the preview page. Writes only when each price is still what the preview showed, and
 * moves the other unsold units of the same item with it.
 */
export async function confirmReprice(form: FormData) {
  await requireAdmin();
  const pct = Number(form.get("pct"));
  if (!Number.isFinite(pct) || pct === 0) go("/admin/bulk", "Reprice cancelled: no percentage.");
  const { rows } = await loadInventory();
  const bySku = new Map(rows.map((r) => [r.sku.toUpperCase(), r]));
  const updates = new Map<string, UpdateListing>();
  const skipped: string[] = [];
  for (const sku of form.getAll("sku").map(String)) {
    const r = bySku.get(sku.toUpperCase());
    const was = parseMoney(form.get(`was:${sku}`));
    if (!r || r.listPrice === null || was === undefined || was === null || !sameMoney(r.listPrice, was)) {
      skipped.push(`${sku} (price changed or missing)`);
      continue;
    }
    const to = pctPrice(r.listPrice, pct);
    for (const u of unitsWithPrice(rows, r)) updates.set(u.sku, { action: "update", sku: u.sku, listPrice: to });
  }
  go("/admin/bulk", await send([...updates.values()], skipped));
}

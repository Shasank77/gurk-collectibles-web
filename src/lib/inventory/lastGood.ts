/**
 * A backup of the last good Inventory read, kept in Cloudflare's cache for a week, so the shop stays open with
 * yesterday's stock if the Sheet or the Apps Script is down for a while. The shop only (never checkout or admin,
 * which always read the Sheet live and fail loudly).
 */
import type { Inventory } from "./source";

const KEY = "https://inventory-backup.internal/last-good";
const KEEP_SECONDS = 7 * 24 * 60 * 60;

/** Cloudflare's default cache, or null outside a Worker (tests, local dev). */
function edge(): Cache | null {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return c?.default ?? null;
}

/** Saves a live read as the backup. Never throws. */
export async function saveLastGood(inv: Inventory): Promise<void> {
  const cache = edge();
  if (!cache || inv.source !== "sheet" || !inv.rows.length) return;
  try {
    const body = JSON.stringify({ ...inv, savedAt: new Date().toISOString() });
    await cache.put(KEY, new Response(body, { headers: { "content-type": "application/json", "cache-control": `max-age=${KEEP_SECONDS}` } }));
  } catch {
    // A missed backup only matters if the Sheet also fails before the next one.
  }
}

/** The backup, or null when there is none. Never throws. */
export async function loadLastGood(): Promise<Inventory | null> {
  const cache = edge();
  if (!cache) return null;
  try {
    const res = await cache.match(KEY);
    if (!res) return null;
    const inv = (await res.json()) as Inventory;
    return Array.isArray(inv.rows) && inv.rows.length ? { ...inv, sales: inv.sales ?? [] } : null;
  } catch {
    return null;
  }
}

/** After a failed read, try the Sheet again this soon (not every page view, not a full 5 minutes). */
export const RETRY_AFTER_FAILURE_MS = 60 * 1000;

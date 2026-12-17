"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { clearCatalogueCache } from "@/lib/catalogue";
import { MAX_PHOTOS, writeSheet, type PhotoEntry, type PhotoUpload, type UpdateListing } from "@/lib/inventory/write";

export type AddState = { ok: boolean; message: string; sku?: string };

const TYPES = ["Pokémon card", "Pokémon sealed", "Coin", "Lot"];

/** Photos from the picker, in order. Uploads must be JPEG/PNG/WebP; kept ones must be https URLs. */
function photosFrom(form: FormData): PhotoEntry[] {
  const raw = JSON.parse(String(form.get("photos") || "[]")) as PhotoEntry[];
  return raw
    .filter((p) =>
      "url" in p
        ? typeof p.url === "string" && /^https:\/\//.test(p.url)
        : /^image\/(jpeg|png|webp)$/.test(p.mimeType) && typeof p.data === "string",
    )
    .slice(0, MAX_PHOTOS);
}

function money(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export async function addListing(_prev: AddState, form: FormData): Promise<AddState> {
  await requireAdmin();
  const item = String(form.get("item") ?? "").trim();
  const type = String(form.get("type") ?? "");
  const condition = String(form.get("condition") ?? "").trim();
  const status = form.get("status") === "Listed" ? "Listed" : "In stock";
  if (!item) return { ok: false, message: "Add the item name." };
  if (!TYPES.includes(type)) return { ok: false, message: "Pick a type." };

  let photos: PhotoUpload[] = [];
  try {
    photos = photosFrom(form).filter((p): p is PhotoUpload => !("url" in p));
  } catch {
    return { ok: false, message: "Couldn't read the photos. Try adding them again." };
  }

  try {
    const res = await writeSheet({
      action: "add",
      item,
      type,
      condition,
      status,
      cost: money(form.get("cost")),
      listPrice: money(form.get("listPrice")),
      notes: String(form.get("notes") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      photos,
    });
    clearCatalogueCache();
    return { ok: true, message: `Added ${res.sku}${photos.length ? ` with ${photos.length} photo(s)` : ""}.`, sku: res.sku };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export type EditState = { ok: boolean; message: string; photos?: string[] };

/** Edit an item's name, condition, public description and photos (add, remove, reorder). */
export async function editListing(_prev: EditState, form: FormData): Promise<EditState> {
  await requireAdmin();
  const sku = String(form.get("sku") ?? "").trim();
  const item = String(form.get("item") ?? "").trim();
  if (!sku) return { ok: false, message: "Missing SKU." };
  if (!item) return { ok: false, message: "The item name can't be empty." };
  let photos: PhotoEntry[];
  try {
    photos = photosFrom(form);
  } catch {
    return { ok: false, message: "Couldn't read the photos. Try adding them again." };
  }
  try {
    const res = await writeSheet({
      action: "update",
      sku,
      item,
      condition: String(form.get("condition") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      photos,
    });
    clearCatalogueCache();
    return { ok: true, message: `${sku} saved.`, photos: res.photos };
  } catch (e) {
    return { ok: false, message: `${sku}: ${(e as Error).message}` };
  }
}

/** Rulebook P1/P3: eBay fee comes from the Sheet's formula; direct sales overwrite it. */
function feesFor(channel: string, price: number | null): number | null | undefined {
  if (price === null) return undefined;
  if (channel === "cash") return 0;
  if (channel === "paypal") return Math.round((price * 0.029 + 0.3) * 100) / 100;
  return undefined; // eBay: keep the formula
}

export async function updateListing(form: FormData) {
  await requireAdmin();
  const sku = String(form.get("sku") ?? "").trim();
  const op = String(form.get("op") ?? "");
  const back = String(form.get("back") ?? "/admin/items");
  const body: UpdateListing = { action: "update", sku };

  if (op === "price") body.listPrice = money(form.get("listPrice"));
  else if (op === "listed") {
    body.status = "Listed";
    const lp = money(form.get("listPrice"));
    if (lp !== null) body.listPrice = lp;
  } else if (op === "instock") body.status = "In stock";
  else if (op === "keep") body.status = "Keep (PC)";
  else if (op === "remove") body.status = "Removed";
  else if (op === "restore") body.status = "In stock";
  else if (op === "duplicate") {
    let msg: string;
    try {
      const res = await writeSheet({ action: "duplicate", sku });
      clearCatalogueCache();
      msg = `Added another unit of ${sku} as ${res.sku}`;
    } catch (e) {
      msg = `${sku}: ${(e as Error).message}`;
    }
    redirect(`${back}${back.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);
  }
  else if (op === "sold") {
    const soldPrice = money(form.get("soldPrice"));
    if (soldPrice === null) redirect(`${back}${back.includes("?") ? "&" : "?"}msg=${encodeURIComponent(`${sku}: add the sold price`)}`);
    body.status = "Sold";
    body.soldPrice = soldPrice;
    const postage = money(form.get("postage"));
    if (postage !== null) body.postage = postage;
    const fees = feesFor(String(form.get("channel") ?? "ebay"), soldPrice);
    if (fees !== undefined) body.fees = fees;
  } else redirect(back);

  let msg: string;
  try {
    await writeSheet(body);
    clearCatalogueCache();
    msg = `${sku} updated`;
  } catch (e) {
    msg = `${sku}: ${(e as Error).message}`;
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);
}

/**
 * Fills stock images in batches: singles from the Pokémon TCG API, then TCGplayer (TCGCSV) when it has no image or is
 * down; sealed from TCGplayer. Lists the SKUs neither source matched cleanly.
 */
export async function findStockImages(form: FormData) {
  await requireAdmin();
  const back = String(form.get("back") ?? "/admin/items");
  let msg: string;
  try {
    const r = await writeSheet({ action: "stockImages", limit: 15 });
    clearCatalogueCache();
    msg =
      `Stock images: ${r.filled ?? 0} found, ${r.notFound ?? 0} not found` +
      (r.failed ? `, ${r.failed} skipped (API busy, wait a minute)` : "") +
      `. ${r.remaining ?? 0} left${r.remaining ? ": press again to continue." : "."}` +
      (r.missing?.length
        ? ` No clean match, add your own photo: ${r.missing.slice(0, 30).join(", ")}${r.missing.length > 30 ? ` and ${r.missing.length - 30} more` : ""}.`
        : "");
  } catch (e) {
    msg = `Stock images: ${(e as Error).message}`;
  }
  redirect(`${back}${back.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`);
}

export type LookupState = { ok: boolean; message: string; hits: import("@/lib/cardLookup").CardHit[] };

/** Admin → Add: search the Pokémon TCG API for a card (POKEMONTCG_KEY optional, raises rate limits). */
export async function lookupCards(query: string): Promise<LookupState> {
  await requireAdmin();
  const { searchCards } = await import("@/lib/cardLookup");
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return { ok: false, message: "Type a card name, and the number if you have it.", hits: [] };
  try {
    const hits = await searchCards(q, { apiKey: process.env.POKEMONTCG_KEY?.trim() || undefined });
    return { ok: true, message: hits.length ? "" : "No cards found. Try just the name, or name and number.", hits };
  } catch (e) {
    return { ok: false, message: (e as Error).message, hits: [] };
  }
}

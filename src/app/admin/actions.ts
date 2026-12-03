"use server";

import { redirect } from "next/navigation";
import { clearCatalogueCache } from "@/lib/catalogue";
import { writeSheet, type PhotoUpload, type UpdateListing } from "@/lib/inventory/write";

export type AddState = { ok: boolean; message: string; sku?: string };

const TYPES = ["Pokémon card", "Pokémon sealed", "Coin", "Lot"];
const MAX_PHOTOS = 8;

function money(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

export async function addListing(_prev: AddState, form: FormData): Promise<AddState> {
  const item = String(form.get("item") ?? "").trim();
  const type = String(form.get("type") ?? "");
  const condition = String(form.get("condition") ?? "").trim();
  const status = form.get("status") === "Listed" ? "Listed" : "In stock";
  if (!item) return { ok: false, message: "Add the item name." };
  if (!TYPES.includes(type)) return { ok: false, message: "Pick a type." };

  let photos: PhotoUpload[] = [];
  try {
    photos = (JSON.parse(String(form.get("photos") || "[]")) as PhotoUpload[])
      .filter((p) => /^image\/(jpeg|png|webp)$/.test(p.mimeType) && typeof p.data === "string")
      .slice(0, MAX_PHOTOS);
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
      photos,
    });
    clearCatalogueCache();
    return { ok: true, message: `Added ${res.sku}${photos.length ? ` with ${photos.length} photo(s)` : ""}.`, sku: res.sku };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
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

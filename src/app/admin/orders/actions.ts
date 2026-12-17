"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { getOrder, setShipped } from "@/lib/adminOrders";
import { splitFee } from "@/lib/checkout";
import { writeSheet } from "@/lib/inventory/write";
import { sydneyDay } from "@/lib/sales";

/** "$7.45" -> 7.45; blank or not a sensible amount -> null. */
function postageOf(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  const n = Number(s);
  return s && Number.isFinite(n) && n > 0 && n < 500 ? Math.round(n * 100) / 100 : null;
}

const back = (show: string, msg: string) => redirect(`/admin/orders?show=${show}&msg=${encodeURIComponent(msg)}`);

/** Mark an order shipped (with an optional tracking number), or back to "to ship". */
export async function shipOrder(form: FormData) {
  await requireAdmin();
  const id = String(form.get("id") ?? "");
  const show = String(form.get("show") ?? "toship");
  const undo = form.get("op") === "undo";
  const tracking = String(form.get("tracking") ?? "").replace(/\s+/g, "").toUpperCase().slice(0, 40);
  let msg: string;
  try {
    const o = await getOrder(id);
    if (!o?.paymentIntent) throw new Error("order not found");
    // Rule D5: every parcel is photographed before it's posted.
    if (!undo && o.tier.id !== "letter" && form.get("photo") !== "on") throw new Error('tick "Parcel photo saved" first');
    await setShipped(o.paymentIntent, undo ? "" : sydneyDay(), tracking);
    msg = undo ? `${o.ref} is back in "To ship".` : `${o.ref} marked shipped${tracking ? ` (${tracking})` : ""}.`;
    // The postage you paid goes in the Sheet's Postage cost, split across the items by price, so profit uses it.
    const postage = undo ? null : postageOf(form.get("postage"));
    const items = o.items.filter((l) => l.sku);
    if (postage !== null && items.length) {
      const shares = splitFee(postage, items.map((l) => l.price));
      try {
        await Promise.all(items.map((l, i) => writeSheet({ action: "update", sku: l.sku, postage: shares[i] })));
        msg += ` Postage $${postage.toFixed(2)} saved to the Sheet.`;
      } catch (e) {
        msg += ` Postage wasn't saved to the Sheet: ${(e as Error).message}`;
      }
    }
  } catch (e) {
    msg = `Couldn't update: ${(e as Error).message}`;
  }
  back(show, msg);
}

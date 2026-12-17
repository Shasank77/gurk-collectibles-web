"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { getOrder, setShipped } from "@/lib/adminOrders";
import { sydneyDay } from "@/lib/sales";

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
    await setShipped(o.paymentIntent, undo ? "" : sydneyDay(), tracking);
    msg = undo ? `${o.ref} is back in "To ship".` : `${o.ref} marked shipped${tracking ? ` (${tracking})` : ""}.`;
  } catch (e) {
    msg = `Couldn't update: ${(e as Error).message}`;
  }
  back(show, msg);
}

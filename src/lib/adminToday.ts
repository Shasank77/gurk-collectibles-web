/**
 * The dashboard's "Today" strip: what needs doing now, each count linking to where you do it.
 * Pure so it can be tested; the page loads the orders, the Sheet rows and the open checkouts.
 */
import type { Order } from "@/lib/orderLabels";
import type { InventoryRow } from "@/lib/inventory/parse";

export type TodayItem = { id: "post" | "cancel" | "highValue" | "reserved"; label: string; count: number; href: string; note: string; urgent: boolean };

const isFullyRefunded = (o: Pick<Order, "refunded" | "total">) => o.refunded > 0 && o.refunded >= o.total - 0.005;

/** Paid, not shipped, not refunded and no cancel request: these go in the post. */
export const toPost = (orders: Order[]) => orders.filter((o) => !o.shipped && !isFullyRefunded(o) && !o.cancelRequested);

/** Buyer asked to cancel and it hasn't shipped or been refunded yet. */
export const cancelRequests = (orders: Order[]) => orders.filter((o) => o.cancelRequested && !o.shipped && o.refunded === 0);

/**
 * Rows marked Reserved, split into those held by a checkout that's still open and those that aren't ("stuck": the
 * checkout ended but the row wasn't put back). `openSkus` is null when the open checkouts couldn't be read.
 */
export function reservedRows(rows: InventoryRow[], openSkus: Set<string> | null) {
  const reserved = rows.filter((r) => r.status.toLowerCase() === "reserved");
  const stuck = openSkus ? reserved.filter((r) => !openSkus.has(r.sku.toUpperCase())) : [];
  return { reserved, stuck };
}

export function todayStrip(orders: Order[] | null, rows: InventoryRow[], openSkus: Set<string> | null): TodayItem[] {
  const items: TodayItem[] = [];
  if (orders) {
    const post = toPost(orders);
    const cancel = cancelRequests(orders);
    const high = post.filter((o) => o.highValue);
    items.push(
      { id: "post", label: "Orders to post", count: post.length, href: "/admin/orders?show=toship", note: "Paid and not shipped", urgent: post.length > 0 },
      { id: "cancel", label: "Cancel requests", count: cancel.length, href: "/admin/orders?show=toship", note: "Refund, don't post", urgent: cancel.length > 0 },
      { id: "highValue", label: "$100+ to pack", count: high.length, href: "/admin/orders?show=toship", note: "Signature, video, void seal", urgent: high.length > 0 },
    );
  }
  const { reserved, stuck } = reservedRows(rows, openSkus);
  items.push({
    id: "reserved",
    label: "Stuck in Reserved",
    count: openSkus ? stuck.length : reserved.length,
    href: "/admin/items?show=reserved",
    note: openSkus
      ? `${reserved.length - stuck.length} held by an open checkout`
      : "Couldn't check open checkouts, so this is every Reserved row",
    urgent: (openSkus ? stuck.length : 0) > 0,
  });
  return items;
}

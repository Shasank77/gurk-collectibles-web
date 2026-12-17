import { orderStatus, type Order } from "@/lib/orderLabels";

type QueueOrder = Pick<Order, "refunded" | "total" | "shipped" | "cancelRequested" | "created">;

/**
 * Orders to print labels for: unshipped, oldest first. Orders the buyer asked to cancel, or that were refunded in full,
 * are held back so a label isn't printed for a parcel that shouldn't go.
 */
export function printQueue<T extends QueueOrder>(orders: T[]): { list: T[]; held: T[] } {
  const toShip = orders.filter((o) => !o.shipped);
  const held = toShip.filter((o) => ["refunded", "cancel-requested"].includes(orderStatus(o).id));
  const list = toShip.filter((o) => !held.includes(o)).sort((a, b) => a.created - b.created);
  return { list, held };
}

import { describe, expect, it } from "vitest";
import { reservedRows, todayStrip } from "../adminToday";
import type { InventoryRow } from "../inventory/parse";
import type { Order } from "../orderLabels";

const row = (sku: string, status: string): InventoryRow => ({
  sku, item: sku, type: "Pokémon card", condition: "NM", status, cost: null, marketValue: null, listPrice: 10, compsChecked: "",
  listedDate: null, soldPrice: null, soldDate: null, fees: null, postage: null, notes: "", photos: "", description: "", stockImage: "",
});

const order = (o: Partial<Order>): Order =>
  ({ id: "cs_live_x", ref: "GC-X", created: 0, test: false, name: "", email: "", phone: "", items: [], itemsTotal: 50, shippingPaid: 0,
    total: 50, highValue: false, paymentIntent: "pi_x", shipped: null, refunded: 0, cancelRequested: "", ...o }) as Order;

describe("todayStrip", () => {
  it("counts orders to post, cancel requests and $100+ orders", () => {
    const orders = [
      order({}),
      order({ highValue: true, total: 150 }),
      order({ shipped: { on: "2026-12-10", tracking: "" } }),
      order({ cancelRequested: "2026-12-16" }),
      order({ refunded: 50 }),
    ];
    const s = Object.fromEntries(todayStrip(orders, [], new Set()).map((i) => [i.id, i.count]));
    expect(s).toEqual({ post: 2, cancel: 1, highValue: 1, reserved: 0 });
  });
  it("leaves the order tiles out when Stripe couldn't be read", () => {
    expect(todayStrip(null, [], new Set()).map((i) => i.id)).toEqual(["reserved"]);
  });
});

describe("reservedRows", () => {
  const rows = [row("P001", "Reserved"), row("P002", "reserved"), row("P003", "Listed")];
  it("calls a Reserved row stuck when no open checkout holds it", () => {
    const r = reservedRows(rows, new Set(["P001"]));
    expect(r.reserved.map((x) => x.sku)).toEqual(["P001", "P002"]);
    expect(r.stuck.map((x) => x.sku)).toEqual(["P002"]);
  });
  it("can't tell which are stuck without the open checkouts", () => {
    expect(reservedRows(rows, null).stuck).toEqual([]);
    expect(todayStrip(null, rows, null)[0]).toMatchObject({ count: 2, urgent: false });
  });
});

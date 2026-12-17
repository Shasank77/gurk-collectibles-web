import { describe, expect, it } from "vitest";
import { coinCountdown, personalCollection, priceGaps, profitByMonth } from "../inventory/insights";
import type { InventoryRow } from "../inventory/parse";
import { orderStats } from "../orderStats";
import type { Order } from "../orderLabels";

const row = (o: Partial<InventoryRow>): InventoryRow => ({
  sku: "P1", item: "x", type: "Pokémon card", condition: "NM", status: "Listed", cost: null, marketValue: null, listPrice: null, compsChecked: "",
  listedDate: null, soldPrice: null, soldDate: null, fees: null, postage: null, notes: "", photos: "", description: "", stockImage: "", ...o,
});

describe("insights", () => {
  it("totals the PC apart from stock", () => {
    expect(personalCollection([row({ status: "Keep (PC)", marketValue: 50, cost: 20 }), row({ marketValue: 10 })])).toEqual({ lines: 1, value: 50, cost: 20 });
  });
  it("ranks list price over market value", () => {
    const g = priceGaps([row({ sku: "A", listPrice: 110, marketValue: 100 }), row({ sku: "B", listPrice: 150, marketValue: 100 }), row({ sku: "C", listPrice: 10 })]);
    expect(g.map((x) => [x.row.sku, Math.round(x.gap * 100)])).toEqual([["B", 50], ["A", 10]]);
  });
  it("splits each month's sales between the website and the rest", () => {
    const m = profitByMonth([
      row({ status: "Sold", soldPrice: 110, soldDate: "2026-12-02", fees: 0, cost: 50, notes: "Website order cs_live_1" }),
      row({ status: "Sold", soldPrice: 55, soldDate: "2026-12-09", fees: 7.67 }),
      row({ status: "Sold", soldPrice: 20, soldDate: "2026-11-30", fees: 0 }),
    ]);
    expect(m.map((x) => x.month)).toEqual(["2026-12", "2026-11"]);
    expect(m[0]).toMatchObject({ lines: 2, sales: 165, website: 110, other: 55, profit: 93.03, missingCost: 1 });
  });
  it("counts down the coin exit", () => {
    const c = coinCountdown(
      [row({ type: "Coin", status: "Sold", soldPrice: 100 }), row({ type: "Coin", marketValue: 300 }), row({ marketValue: 999 })],
      "2026-12-17",
      "2027-02-28",
    );
    expect(c).toEqual({ soldLines: 1, leftLines: 1, leftValue: 300, share: 0.25, daysLeft: 73 });
  });
});

describe("orderStats", () => {
  const o = (x: Partial<Order>) => ({ test: false, refunded: 0, total: 50, shippingPaid: 9, email: "", name: "", ...x }) as Order;
  it("averages real orders and finds repeat buyers", () => {
    const s = orderStats([
      o({ email: "A@x.com", name: "Ann", total: 100 }),
      o({ email: "a@x.com", total: 220, shippingPaid: 0 }),
      o({ email: "b@x.com", total: 60 }),
      o({ test: true, total: 999 }),
      o({ refunded: 50, total: 50 }),
    ]);
    expect(s).toMatchObject({ orders: 3, average: 126.67 });
    expect(s.freeShippingShare).toBeCloseTo(1 / 3);
    expect(s.repeat).toEqual([{ name: "Ann", email: "A@x.com", orders: 2, spent: 320 }]);
  });
});

import { describe, expect, it } from "vitest";
import { keepAt, refunds, sellersByType, siteVsEbay } from "../inventory/sellers";
import type { InventoryRow } from "../inventory/parse";

const row = (o: Partial<InventoryRow>): InventoryRow => ({
  sku: "P1",
  item: "x",
  type: "Pokémon card",
  condition: "NM",
  status: "Listed",
  cost: null,
  marketValue: null,
  listPrice: null,
  compsChecked: "",
  listedDate: null,
  soldPrice: null,
  soldDate: null,
  fees: null,
  postage: null,
  notes: "",
  photos: "",
  description: "",
  stockImage: "",
  ...o,
});

describe("sellersByType", () => {
  it("ranks types by sales with days to sell and sell-through", () => {
    const t = sellersByType([
      row({ type: "Sealed", status: "Sold", soldPrice: 300, listedDate: "2026-12-01", soldDate: "2026-12-11" }),
      row({ type: "Sealed" }),
      row({ status: "Sold", soldPrice: 50, listedDate: "2026-12-01", soldDate: "2026-12-03" }),
      row({ status: "Sold", soldPrice: 20 }),
      row({ status: "Removed" }),
      row({ status: "Keep (PC)" }),
    ]);
    expect(t).toEqual([
      { type: "Sealed", sold: 1, sales: 300, avgDays: 10, left: 1, sellThrough: 0.5 },
      { type: "Pokémon card", sold: 2, sales: 70, avgDays: 2, left: 0, sellThrough: 1 },
    ]);
  });
});

describe("site versus eBay", () => {
  it("compares take-home per sale", () => {
    expect(keepAt(100)).toEqual({ price: 100, site: 98, ebay: 86.3, extra: 11.7 });
  });
  it("totals website sales only", () => {
    const s = siteVsEbay([
      row({ status: "Sold", soldPrice: 100, notes: "Website order cs_live_a" }),
      row({ status: "Sold", soldPrice: 100 }),
    ]);
    expect(s).toEqual({ lines: 1, sales: 100, extra: 11.7 });
  });
});

describe("refunds", () => {
  const o = (id: string, refunded: number, total = 100) => ({
    id,
    ref: id.toUpperCase(),
    created: Date.parse("2026-12-05T00:00:00Z"),
    refunded,
    total,
    test: false,
  });
  it("finds refunds still counted as sales in the Sheet", () => {
    const r = refunds(
      [o("cs_a", 100), o("cs_b", 20), o("cs_c", 0)],
      [
        row({ sku: "A1", status: "Sold", soldPrice: 90, notes: "Website order cs_a" }),
        row({ sku: "B1", status: "Listed", notes: "Website order cs_b" }),
      ],
    );
    expect(r.total).toBe(120);
    expect(r.overCount).toBe(90);
    expect(r.lines.map((l) => [l.ref, l.full, l.stillSold])).toEqual([
      ["CS_A", true, ["A1"]],
      ["CS_B", false, []],
    ]);
    expect(r.lines[0].month).toBe("2026-12");
  });
});

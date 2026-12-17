import { describe, expect, it } from "vitest";
import { gstCsv, gstForQuarter, quarterOf, recentQuarters } from "../inventory/gst";
import type { InventoryRow } from "../inventory/parse";

const row = (o: Partial<InventoryRow>): InventoryRow => ({
  sku: "P1", item: "x", type: "Pokémon card", condition: "NM", status: "Sold", cost: 5, marketValue: null, listPrice: 10, compsChecked: "",
  listedDate: null, soldPrice: 110, soldDate: "2026-11-02", fees: 11, postage: 5.5, notes: "", photos: "", description: "", stockImage: "", ...o,
});

describe("quarterOf", () => {
  it("finds the BAS quarter", () => {
    expect(quarterOf("2026-12-17")).toEqual({ id: "2026-10", start: "2026-10-01", end: "2026-12-31", label: "Oct–Dec 2026" });
    expect(quarterOf("2027-02-28").end).toBe("2027-03-31");
    expect(recentQuarters("2026-12-17", 3).map((q) => q.id)).toEqual(["2026-10", "2026-07", "2026-04"]);
    expect(recentQuarters("2027-01-05", 2).map((q) => q.id)).toEqual(["2027-01", "2026-10"]);
  });
});

describe("gstForQuarter", () => {
  const rows = [
    row({}),
    row({ sku: "P2", soldPrice: 220, fees: null, postage: null, notes: "Website order cs_live_1" }),
    row({ sku: "P3", soldDate: "2026-09-30" }),
    row({ sku: "P4", status: "Listed", soldPrice: null, soldDate: null }),
  ];
  const g = gstForQuarter(rows, quarterOf("2026-12-01"));
  it("adds up sales, GST and credits for sales in the quarter only", () => {
    expect(g.lines.map((l) => l.sku)).toEqual(["P1", "P2"]);
    expect(g.g1).toBe(330);
    expect(g.gstOnSales).toBe(30);
    // P1: fees 11 (GST 1) + postage 5.5 (GST 0.5); P2: eBay formula fee 29.78 (GST 2.71)
    expect(g.credits).toBe(4.21);
    expect(g.net).toBe(25.79);
    expect(g.lines[1].channel).toBe("Website");
  });
  it("exports a CSV with totals and no formula cells", () => {
    const csv = gstCsv(gstForQuarter([row({ item: "=HYPERLINK(1)" })], quarterOf("2026-12-01")));
    expect(csv.split("\r\n")[0]).toMatch(/^Sold date,SKU/);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain("Net GST payable (estimate),,,,8.5");
  });
});

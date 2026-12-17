import { describe, expect, it } from "vitest";
import { agedStock, belowCost, daysSince, dropTenPercent, issuesOf, needsFixing } from "../inventory/health";
import type { InventoryRow } from "../inventory/parse";

const row = (o: Partial<InventoryRow>): InventoryRow => ({
  sku: "P1", item: "x", type: "Pokémon card", condition: "NM", status: "Listed", cost: 5, marketValue: null, listPrice: 10, compsChecked: "",
  listedDate: null, soldPrice: null, soldDate: null, fees: null, postage: null, notes: "", photos: "https://p/1.jpg", description: "", stockImage: "", ...o,
});

describe("needsFixing", () => {
  it("finds missing cost, price and images", () => {
    expect(issuesOf(row({}))).toEqual([]);
    expect(issuesOf(row({ cost: null, listPrice: null, photos: "" }))).toEqual(["no cost", "no list price", "no image at all"]);
    expect(issuesOf(row({ photos: "", stockImage: "https://img/x.png" }))).toEqual(["no photo"]);
  });
  it("skips sold, removed and PC rows, and puts no-image rows first", () => {
    const f = needsFixing([
      row({ sku: "A", cost: null, listPrice: 500 }),
      row({ sku: "B", photos: "", listPrice: 5 }),
      row({ sku: "C", cost: null, status: "Sold", soldPrice: 9 }),
      row({ sku: "D", cost: null, status: "Removed" }),
      row({ sku: "E", cost: null, status: "Keep (PC)" }),
    ]);
    expect(f.rows.map((x) => x.row.sku)).toEqual(["B", "A"]);
    expect(f.counts).toMatchObject({ "no cost": 1, "no image at all": 1 });
    expect(f.soldNoCost).toBe(1);
  });
});

describe("agedStock", () => {
  it("buckets rows listed 30, 60 and 90+ days ago, oldest first", () => {
    const today = "2026-12-17";
    const a = agedStock(
      [
        row({ sku: "N", listedDate: "2026-12-01" }),
        row({ sku: "M", listedDate: "2026-11-10" }),
        row({ sku: "O", listedDate: "2026-08-01" }),
        row({ sku: "S", listedDate: "2026-08-01", status: "Sold", soldPrice: 10 }),
        row({ sku: "X" }),
      ],
      today,
    );
    expect(a.aged.map((x) => [x.row.sku, x.bucket])).toEqual([["O", 90], ["M", 30]]);
    expect(a.noDate).toBe(1);
    expect(daysSince("2026-11-17", today)).toBe(30);
  });
});

describe("dropTenPercent", () => {
  it("takes at least 10% off and ends in .99", () => {
    expect(dropTenPercent(349)).toBe(313.99);
    expect(dropTenPercent(349.99)).toBe(314.99);
    expect(dropTenPercent(100)).toBe(89.99);
    expect(dropTenPercent(5)).toBe(3.99);
    expect(dropTenPercent(1)).toBe(0.99); // floor
  });
  it("warns when the price wouldn't cover cost plus the eBay fee", () => {
    expect(belowCost(20, 18)).toBe(true);
    expect(belowCost(20, null)).toBe(false);
    expect(belowCost(100, 50)).toBe(false);
  });
});

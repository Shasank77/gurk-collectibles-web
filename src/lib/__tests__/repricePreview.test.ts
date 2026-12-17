import { describe, expect, it } from "vitest";
import { repricePreview } from "../inventory/repricePreview";
import type { InventoryRow } from "../inventory/parse";

const row = (p: Partial<InventoryRow>): InventoryRow =>
  ({
    sku: "S001",
    item: "Box",
    type: "Sealed",
    condition: "New",
    status: "Listed",
    cost: null,
    marketValue: null,
    listPrice: null,
    compsChecked: "",
    listedDate: "",
    soldPrice: null,
    soldDate: "",
    fees: null,
    postage: null,
    notes: "",
    photos: "",
    description: "",
    stockImage: "",
    ...p,
  }) as InventoryRow;

describe("repricePreview", () => {
  it("compares list price with market + markup rounded up to .99", () => {
    const [l] = repricePreview([row({ marketValue: 400, listPrice: 449 })], 0.1);
    expect(l.target).toBe(440.99);
    expect(l.change).toBe(-8.01);
  });

  it("counts unit rows once and skips sold, removed, kept and tiny changes", () => {
    const lines = repricePreview(
      [
        row({ sku: "S003", marketValue: 400, listPrice: 449 }),
        row({ sku: "S003-2", marketValue: 400, listPrice: 449 }),
        row({ sku: "S004", marketValue: 100, listPrice: 100, status: "Sold" }),
        row({ sku: "S005", marketValue: 100, listPrice: 100, status: "Removed" }),
        row({ sku: "S006", marketValue: 100, listPrice: 100, status: "Keep" }),
        row({ sku: "S007", marketValue: 100, listPrice: 110.5 }),
      ],
      0.1,
    );
    expect(lines.map((l) => [l.sku, l.units])).toEqual([["S003", 2]]);
  });

  it("flags a rule price that won't cover cost plus the eBay fee", () => {
    const [l] = repricePreview([row({ marketValue: 50, listPrice: 80, cost: 60 })], 0.1);
    expect(l.belowCost).toBe(true);
  });
});

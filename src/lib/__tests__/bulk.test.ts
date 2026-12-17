import { describe, expect, it } from "vitest";
import { canMove, parseMoney, pctPrice, unitsWithPrice } from "../inventory/bulk";
import type { InventoryRow } from "../inventory/parse";

const row = (o: Partial<InventoryRow>): InventoryRow => ({
  sku: "S003",
  item: "Surging Sparks Booster Box",
  type: "Sealed",
  condition: "Sealed",
  status: "Listed",
  cost: null,
  marketValue: null,
  listPrice: 449,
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

describe("bulk edit helpers", () => {
  it("reads money boxes", () => {
    expect(parseMoney("$1,234.5")).toBe(1234.5);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("abc")).toBeUndefined();
    expect(parseMoney("-5")).toBeUndefined();
  });

  it("moves prices by a percentage and ends them in .99", () => {
    expect(pctPrice(449, -10)).toBe(403.99);
    expect(pctPrice(100, 5)).toBe(105.99);
    expect(pctPrice(1.5, -50)).toBe(0.99);
  });

  it("finds the unsold units that share a listing", () => {
    const rows = [
      row({}),
      row({ sku: "S003-2" }),
      row({ sku: "S003-3", status: "Sold", soldPrice: 449 }),
      row({ sku: "S003-4", listPrice: 399 }),
      row({ sku: "S004" }),
    ];
    expect(unitsWithPrice(rows, rows[0]).map((r) => r.sku)).toEqual(["S003", "S003-2"]);
  });

  it("never moves Reserved, sold or PC rows", () => {
    expect(canMove(row({ status: "In stock" }), "listed")).toBe(true);
    expect(canMove(row({ status: "Reserved" }), "remove")).toBe(false);
    expect(canMove(row({ status: "Keep (PC)" }), "instock")).toBe(false);
    expect(canMove(row({ status: "Listed", soldPrice: 10 }), "remove")).toBe(false);
  });
});

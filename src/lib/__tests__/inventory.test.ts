import { describe, expect, it } from "vitest";
import { ebayFee, ebayTakeHome, gstIn, profitAfterGst } from "../inventory/fees";
import { parseInventory, type InventoryRow } from "../inventory/parse";
import { byType, coinsLeft, lotCandidates, salesVsPlan, todaysPicks, totals } from "../inventory/metrics";
import sample from "@/data/inventory.sample.json";

const HEADER = ["SKU", "Item", "Type", "Condition / grade", "Status", "Cost", "Market value", "List price", "Comps checked", "Listed date", "Sold price", "Sold date", "Selling fees (auto eBay 13.4% + $0.30; overwrite for direct sales)", "Postage cost", "Profit (after GST)", "Notes"];
const row = (o: Partial<Record<string, unknown>>) => HEADER.map((h) => o[h] ?? "");

const grid = [
  ["Stock at cost", 0],
  [],
  HEADER,
  row({ SKU: "A1", Item: "Big card", Type: "Pokémon card", Status: "In stock", "Market value": 300 }),
  row({ SKU: "A2", Item: "Mid card", Type: "Pokémon card", Status: "In stock", "Market value": 50, "List price": 55 }),
  row({ SKU: "A3", Item: "Cheap card", Type: "Pokémon card", Status: "In stock", "Market value": 8 }),
  row({ SKU: "A4", Item: "PC card", Type: "Pokémon card", Status: "Keep (PC)", "Market value": 900 }),
  row({ SKU: "S1", Item: "ETB", Type: "Pokémon sealed", Status: "Sold", Cost: 60, "Market value": 110, "Sold price": 110, "Sold date": "2026-12-10", "Postage cost": 12 }),
  row({ SKU: "S2", Item: "Box", Type: "Pokémon sealed", Status: "Sold", "Sold price": "$220.00", "Sold date": "2027-01-04T13:00:00.000Z", "Selling fees (auto eBay 13.4% + $0.30; overwrite for direct sales)": 6.68 }),
  row({ SKU: "N1", Item: "Coin set", Type: "Coin", Status: "Listed", "Market value": 40 }),
  row({ SKU: "" }),
];

describe("fees (rulebook P1–P3)", () => {
  it("matches the Sheet formulas", () => {
    expect(ebayFee(100)).toBe(13.7);
    expect(gstIn(110)).toBe(10);
    expect(profitAfterGst(110, ebayFee(110), 12, 60)).toBe(15.42);
  });
  it("takes home about $78.50 of $100 on eBay", () => expect(ebayTakeHome(100)).toBeCloseTo(78.5, 0));
});

describe("parseInventory", () => {
  const rows = parseInventory(grid);
  it("finds the header and skips blank SKUs", () => expect(rows.map((r) => r.sku)).toEqual(["A1", "A2", "A3", "A4", "S1", "S2", "N1"]));
  it("parses numbers, money strings and dates", () => {
    const s2 = rows.find((r) => r.sku === "S2")!;
    expect(s2.soldPrice).toBe(220);
    expect(s2.soldDate).toBe("2027-01-05"); // 13:00 UTC is next day in Sydney
    expect(s2.fees).toBe(6.68);
    expect(rows[0].cost).toBeNull();
  });
  it("rejects a sheet without a header", () => expect(() => parseInventory([["x"]])).toThrow(/SKU/));
  it("parses the bundled sample", () => expect(parseInventory((sample as { values: unknown[][] }).values).length).toBeGreaterThan(200));
});

describe("metrics", () => {
  const rows: InventoryRow[] = parseInventory(grid);
  it("totals stock, sales and profit", () => {
    const t = totals(rows);
    expect(t.stockLines).toBe(5);
    expect(t.stockValue).toBe(1298);
    expect(t.sales).toBe(330);
    expect(t.fees).toBeCloseTo(ebayFee(110) + 6.68, 2);
    expect(t.soldMissingCost).toBe(1);
    expect(t.profit).toBeCloseTo(profitAfterGst(110, ebayFee(110), 12, 60) + profitAfterGst(220, 6.68, 0, 0), 2);
  });
  it("leaves Removed items out of stock", () => {
    const removed = parseInventory([...grid.slice(0, -1), row({ SKU: "R1", Item: "Gone", Type: "Coin", Status: "Removed", "Market value": 500 })]);
    expect(totals(removed).stockLines).toBe(5);
    expect(coinsLeft(removed).lines).toBe(1);
  });
  it("groups by type, biggest stock value first", () => expect(byType(rows).map((x) => x.type)).toEqual(["Pokémon card", "Coin", "Pokémon sealed"]));
  it("puts sales in the right plan month", () => {
    const plan = salesVsPlan(rows);
    expect(plan[0]).toMatchObject({ month: "2026-12", sales: 110, soldLines: 1 });
    expect(plan[1]).toMatchObject({ month: "2027-01", sales: 220 });
  });
  it("picks In stock items over $20, highest first, never PC stock", () => {
    const picks = todaysPicks(rows);
    expect(picks.map((p) => p.row.sku)).toEqual(["A1", "A2"]);
    expect(picks[1].price).toBe(55); // list price wins over market value
  });
  it("counts lot candidates and coins left", () => {
    expect(lotCandidates(rows)).toEqual({ lines: 1, value: 8 });
    expect(coinsLeft(rows)).toEqual({ lines: 1, value: 40 });
  });
});

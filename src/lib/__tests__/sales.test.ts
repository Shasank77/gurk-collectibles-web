import { describe, expect, it } from "vitest";
import { bestSale, parseSales, parseTargets, salePrice, saleState, salesToRows, toDay, cartSaving, type Sale } from "../sales";
import { withSale, type Product } from "../catalogue";

const sale = (over: Partial<Sale> = {}): Sale => ({
  name: "Xmas", percent: 20, all: false, categories: [], skus: [], except: [], starts: "", ends: "", ...over,
});

const product = (over: Partial<Product> = {}): Product => ({
  sku: "S013", name: "Phantasmal Flames Elite Trainer Box", set: "Phantasmal Flames", type: "Pokémon sealed", condition: "Sealed",
  language: "English", price: 271.99, images: [], description: "", stockImage: false, ...over,
});

describe("sales", () => {
  it("parses targets: all, category names or slugs, SKUs (units go to the base SKU)", () => {
    expect(parseTargets("All")).toMatchObject({ all: true });
    expect(parseTargets("Sealed, graded, Lots & bundles")).toMatchObject({ categories: ["sealed", "graded", "lots"] });
    expect(parseTargets("s013, P055-2, nonsense")).toMatchObject({ skus: ["S013", "P055"] });
  });

  it("reads the Sales tab, skipping bad rows, and writes it back the same", () => {
    const rows = [
      ["Name", "% off", "Applies to", "Except", "Starts", "Ends"],
      ["Xmas", "15%", "Sealed", "S003", "2026-12-10", "24/12/2026"],
      ["", 10, "All", "", "", ""],
      ["Too much", 95, "All", "", "", ""],
    ];
    const sales = parseSales(rows);
    expect(sales).toEqual([sale({ name: "Xmas", percent: 15, categories: ["sealed"], except: ["S003"], starts: "2026-12-10", ends: "2026-12-24" })]);
    expect(parseSales(salesToRows(sales))).toEqual(sales);
  });

  it("dates are inclusive Sydney days", () => {
    const s = sale({ starts: "2026-12-10", ends: "2026-12-24" });
    expect(saleState(s, "2026-12-09")).toBe("scheduled");
    expect(saleState(s, "2026-12-10")).toBe("running");
    expect(saleState(s, "2026-12-24")).toBe("running");
    expect(saleState(s, "2026-12-25")).toBe("ended");
    expect(saleState(sale(), "2030-01-01")).toBe("running");
    expect(toDay("2026-1-5")).toBe("2026-01-05");
  });

  it("biggest running discount wins; except beats applies-to", () => {
    const sales = [sale({ all: true, percent: 10 }), sale({ categories: ["sealed"], percent: 25 }), sale({ all: true, percent: 50, starts: "2027-01-01" })];
    expect(bestSale(sales, "S013-2", "sealed", "2026-12-06")?.percent).toBe(25);
    expect(bestSale(sales, "P001", "singles", "2026-12-06")?.percent).toBe(10);
    expect(bestSale([sale({ all: true, except: ["S003"] })], "S003-2", "sealed", "2026-12-06")).toBeUndefined();
    expect(bestSale([sale({ all: true, except: ["sealed"] })], "S013", "sealed", "2026-12-06")).toBeUndefined();
  });

  it("prices to the cent and keeps the normal price as wasPrice", () => {
    expect(salePrice(271.99, 20)).toBe(217.59);
    expect(salePrice(0.99, 15)).toBe(0.84);
    const p = withSale(product(), [sale({ skus: ["S013"], ends: "2026-12-24" })], "2026-12-06");
    expect(p).toMatchObject({ price: 217.59, wasPrice: 271.99, sale: { name: "Xmas", percent: 20, ends: "2026-12-24" } });
    expect(withSale(product({ price: null }), [sale({ all: true })], "2026-12-06").price).toBeNull();
    expect(withSale(product(), [sale({ skus: ["P001"] })], "2026-12-06").wasPrice).toBeUndefined();
  });
});

describe("cart saving", () => {
  it("adds up what the sale takes off, to the cent", () => {
    expect(cartSaving([{ price: 89.99, was: 99.99 }, { price: 20 }, { price: 8.5, was: 10 }])).toBe(11.5);
    expect(cartSaving([{ price: 20 }])).toBe(0);
    expect(cartSaving([{ price: 20, was: 15 }])).toBe(0);
  });
});

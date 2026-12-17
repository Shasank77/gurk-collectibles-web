import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { browseHref, filterProducts, parseBrowse, savingOf } from "../browse";

const p = (sku: string, price: number, wasPrice?: number): Product => ({
  sku, name: sku, set: "", type: "Pokémon card", condition: "Near Mint", language: "English", price, images: [], stockImage: false,
  description: "", ...(wasPrice !== undefined && { wasPrice }),
});
const all = [p("A", 90, 100), p("B", 50), p("C", 150, 200), p("D", 20, 22)];

describe("on-sale filter and Biggest saving sort", () => {
  it("reads and writes ?sale=1", () => {
    expect(parseBrowse({ sale: "1" }).sale).toBe(true);
    expect(parseBrowse({}).sale).toBe(false);
    expect(browseHref("/shop", { sale: true, sort: "saving" })).toBe("/shop?sort=saving&sale=1");
  });
  it("keeps only items a sale has cut", () => {
    expect(filterProducts(all, parseBrowse({ sale: "1" })).map((x) => x.sku)).toEqual(["C", "A", "D"]);
  });
  it("sorts the biggest dollar saving first, then the rest high to low", () => {
    expect(filterProducts(all, parseBrowse({ sort: "saving" })).map((x) => x.sku)).toEqual(["C", "A", "D", "B"]);
  });
  it("counts savings only for sale items", () => {
    expect(savingOf(all[0])).toBe(10);
    expect(savingOf(all[1])).toBe(0);
  });
});

import { describe, expect, it } from "vitest";
import { browseHref, filterProducts, paginate, parseBrowse } from "../browse";
import type { Product } from "../catalogue";

const p = (sku: string, name: string, price: number | null, set = ""): Product => ({
  sku, name, set, type: "Pokémon card", condition: "Near Mint", language: "English", price, images: [], stockImage: false, description: "",
});
const all = [p("P1", "Charizard ex", 120, "Obsidian Flames"), p("P2", "Pokémon Eevee", 15, "151"), p("P3", "Mew", null), p("P4", "Charmander", 45, "151")];

describe("shop browsing", () => {
  it("reads filters from the URL and ignores junk", () => {
    expect(parseBrowse({ q: "  char ", sort: "price-asc", min: "20", max: "x", page: "2" })).toEqual({ q: "char", sort: "price-asc", min: 20, max: null, page: 2, cond: null });
    expect(parseBrowse({ sort: "evil", page: "-3" })).toMatchObject({ sort: "price-desc", page: 1 });
  });
  it("searches every word across name and set, accent-insensitive", () => {
    expect(filterProducts(all, parseBrowse({ q: "char 151" })).map((x) => x.sku)).toEqual(["P4"]);
    expect(filterProducts(all, parseBrowse({ q: "EEVÉE" })).map((x) => x.sku)).toEqual(["P2"]);
  });
  it("filters price bands (max is exclusive) and sorts with unpriced last", () => {
    expect(filterProducts(all, parseBrowse({ max: "20" })).map((x) => x.sku)).toEqual(["P2"]);
    expect(filterProducts(all, parseBrowse({ min: "20", max: "50" })).map((x) => x.sku)).toEqual(["P4"]);
    expect(filterProducts(all, parseBrowse({})).map((x) => x.sku)).toEqual(["P1", "P4", "P2", "P3"]);
    expect(filterProducts(all, parseBrowse({ sort: "price-asc" })).map((x) => x.sku)).toEqual(["P2", "P4", "P1", "P3"]);
  });
  it("pages and builds links", () => {
    expect(paginate([1, 2, 3, 4, 5], 9, 2)).toEqual({ items: [5], page: 3, pages: 3 });
    expect(browseHref("/shop", { q: "eevee", sort: "price-desc", min: null, max: 20, page: 1 })).toBe("/shop?q=eevee&max=20");
    expect(browseHref("/shop", {})).toBe("/shop");
  });
});

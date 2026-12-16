import { describe, expect, it } from "vitest";
import { browseHref, filterProducts, paginate, parseBrowse, setsOf, showUpTo } from "../browse";
import type { Product } from "../catalogue";

const p = (sku: string, name: string, price: number | null, set = ""): Product => ({
  sku, name, set, type: "Pokémon card", condition: "Near Mint", language: "English", price, images: [], stockImage: false, description: "",
});
const all = [p("P1", "Charizard ex", 120, "Obsidian Flames"), p("P2", "Pokémon Eevee", 15, "151"), p("P3", "Mew", null), p("P4", "Charmander", 45, "151")];

describe("shop browsing", () => {
  it("reads filters from the URL and ignores junk", () => {
    expect(parseBrowse({ q: "  char ", sort: "price-asc", min: "20", max: "x", page: "2" })).toEqual({ q: "char", sort: "price-asc", min: 20, max: null, page: 2, cond: null, lang: null, set: "" });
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
  it("splits English and Japanese, and finds Japanese items by searching jp", () => {
    const jp: Product = { ...p("P9", "Gengar", 80, "Jet Black Geist"), language: "Japanese" };
    const mixed = [...all, jp];
    expect(parseBrowse({ lang: "JP" }).lang).toBe("Japanese");
    expect(parseBrowse({ lang: "fr" }).lang).toBeNull();
    expect(filterProducts(mixed, parseBrowse({ lang: "jp" })).map((x) => x.sku)).toEqual(["P9"]);
    expect(filterProducts(mixed, parseBrowse({ lang: "en" })).map((x) => x.sku)).not.toContain("P9");
    const coin: Product = { ...p("N1", "Sixpence", 5), type: "Coin" };
    expect(filterProducts([...mixed, coin], parseBrowse({ lang: "en" })).map((x) => x.sku)).not.toContain("N1");
    expect(filterProducts(mixed, parseBrowse({ q: "jp" })).map((x) => x.sku)).toEqual(["P9"]);
    expect(browseHref("/shop", { lang: "Japanese", page: 1 })).toBe("/shop?lang=jp");
  });
  it("filters by set, lists sets with 2+ items, and grows the list with Show more", () => {
    expect(filterProducts(all, parseBrowse({ set: "151" })).map((x) => x.sku)).toEqual(["P4", "P2"]);
    expect(setsOf(all)).toEqual([{ set: "151", count: 2 }]);
    expect(browseHref("/shop", { set: "SV: 151" })).toBe("/shop?set=SV%3A+151");
    expect(showUpTo([1, 2, 3, 4, 5], 2, 2)).toEqual({ items: [1, 2, 3, 4], page: 2, pages: 3, left: 1 });
    expect(showUpTo([1, 2, 3], 9, 2)).toMatchObject({ items: [1, 2, 3], page: 2, left: 0 });
  });
  it("pages and builds links", () => {
    expect(paginate([1, 2, 3, 4, 5], 9, 2)).toEqual({ items: [5], page: 3, pages: 3 });
    expect(browseHref("/shop", { q: "eevee", sort: "price-desc", min: null, max: 20, page: 1 })).toBe("/shop?q=eevee&max=20");
    expect(browseHref("/shop", {})).toBe("/shop");
  });
});

import { describe, expect, it } from "vitest";
import { browseHref, didYouMean, editDistance, filterProducts, gradeOf, gradesOf, paginate, parseBrowse, setsOf, showUpTo, wordForms } from "../browse";
import type { Product } from "../catalogue";

const p = (sku: string, name: string, price: number | null, set = ""): Product => ({
  sku, name, set, type: "Pokémon card", condition: "Near Mint", language: "English", price, images: [], stockImage: false, description: "",
});
const all = [p("P1", "Charizard ex", 120, "Obsidian Flames"), p("P2", "Pokémon Eevee", 15, "151"), p("P3", "Mew", null), p("P4", "Charmander", 45, "151")];

describe("shop browsing", () => {
  it("reads filters from the URL and ignores junk", () => {
    expect(parseBrowse({ q: "  char ", sort: "price-asc", min: "20", max: "x", page: "2" })).toEqual({ q: "char", sort: "price-asc", min: 20, max: null, page: 2, cond: null, lang: null, set: "", grade: null, sale: false });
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

  it("finds cards by number with or without leading zeros", () => {
    const num: Product = { ...p("P20", "Charmander", 350, "Miscellaneous"), number: "004/165" };
    expect(filterProducts([...all, num], parseBrowse({ q: "4/165" })).map((x) => x.sku)).toEqual(["P20"]);
    expect(filterProducts([...all, num], parseBrowse({ q: "004/165" })).map((x) => x.sku)).toEqual(["P20"]);
    expect(filterProducts([...all, num], parseBrowse({ q: "charmander #4/165" })).map((x) => x.sku)).toEqual(["P20"]);
  });
  it("filters slabs by grade and lists the grades in stock", () => {
    const slab = (sku: string, condition: string): Product => ({ ...p(sku, "Gengar", 100), condition });
    const slabs = [slab("G1", "PSA 10"), slab("G2", "CGC 9.5"), slab("G3", "PSA 9"), slab("G4", "CGC Pristine 10"), slab("G5", "PSA 10")];
    expect(gradeOf({ condition: "Mint, Holofoil" })).toBeNull();
    expect(gradeOf({ condition: "CGC Pristine 10" })).toBe("CGC 10");
    expect(gradesOf([...all, ...slabs])).toEqual([
      { grade: "PSA 10", count: 2 },
      { grade: "PSA 9", count: 1 },
      { grade: "CGC 10", count: 1 },
      { grade: "CGC 9.5", count: 1 },
    ]);
    expect(parseBrowse({ grade: "cgc-9.5" }).grade).toBe("CGC 9.5");
    expect(parseBrowse({ grade: "nope" }).grade).toBeNull();
    expect(filterProducts([...all, ...slabs], parseBrowse({ grade: "psa-10" })).map((x) => x.sku).sort()).toEqual(["G1", "G5"]);
    expect(browseHref("/shop/graded", { grade: "CGC 9.5", page: 1 })).toBe("/shop/graded?grade=cgc-9.5");
  });
  it("sorts by newest (Listed date, then SKU number) and by set", () => {
    const items: Product[] = [
      { ...p("P2", "Eevee", 10, "151"), number: "133/165" },
      { ...p("P10", "Pikachu", 10, ""), listed: "2026-12-10" },
      { ...p("P11", "Mew", 10, "151"), number: "151/165" },
      { ...p("S3", "Booster Box", 10, "Black Bolt") },
      { ...p("P1", "Abra", 10, "151"), number: "63/165" },
    ];
    expect(filterProducts(items, parseBrowse({ sort: "newest" })).map((x) => x.sku)).toEqual(["P10", "P11", "S3", "P2", "P1"]);
    expect(filterProducts(items, parseBrowse({ sort: "set" })).map((x) => x.sku)).toEqual(["P1", "P2", "P11", "S3", "P10"]);
    expect(browseHref("/shop", { sort: "newest" })).toBe("/shop?sort=newest");
  });
});

describe("collector shorthand in search", () => {
  const box = (sku: string, name: string, condition = "Sealed"): Product => ({
    sku, name, set: "", type: "Pokémon sealed", condition, language: "English", price: 50, images: [], stockImage: false, description: "",
  });
  const items = [
    box("S1", "Prismatic Evolutions Elite Trainer Box"),
    box("S2", "Destined Rivals Booster Box"),
    { ...box("P1", "Umbreon ex"), type: "Pokémon card", rarity: "Special Illustration Rare", condition: "PSA 10" },
  ];
  const find = (q: string) => filterProducts(items, parseBrowse({ q })).map((x) => x.sku);
  it("expands common abbreviations", () => {
    expect(find("etb")).toEqual(["S1"]);
    expect(find("prismatic etb")).toEqual(["S1"]);
    expect(find("bb")).toEqual(["S2"]);
    expect(find("umbreon sir")).toEqual(["P1"]);
  });
  it("reads psa10 as PSA 10", () => {
    expect(find("psa10")).toEqual(["P1"]);
    expect(wordForms("cgc9.5")).toContain("cgc 9.5");
  });
});

describe("did you mean", () => {
  it("measures typos", () => {
    expect(editDistance("charzard", "charizard")).toBe(1);
    expect(editDistance("umbrion", "umbreon")).toBe(1);
  });
  it("suggests the closest in-stock words, only when that finds something", () => {
    expect(didYouMean(all, "charzard")).toBe("charizard");
    expect(didYouMean(all, "charzard ex")).toBe("charizard ex");
    expect(didYouMean(all, "obsidain flames")).toBe("obsidian flames");
    expect(didYouMean(all, "charizard")).toBeNull();
    expect(didYouMean(all, "blastoise")).toBeNull();
  });
});

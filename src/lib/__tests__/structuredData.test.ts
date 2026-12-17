import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { absolute, breadcrumbList, lastModified, ldJson, productItemList, websiteMarkup } from "../structuredData";
import { site } from "../site";

const p = (o: Partial<Product>): Product => ({
  sku: "P1", name: "Charizard ex", set: "Obsidian Flames", number: "223/197", rarity: "SIR", type: "Pokémon card",
  condition: "Near Mint", language: "English", price: 100, images: [], stockImage: false, description: "", ...o,
});

describe("ldJson", () => {
  it("escapes < so Sheet text can't close the script tag", () => {
    expect(ldJson({ name: "</script><b>" })).not.toContain("<");
  });
});

describe("absolute", () => {
  it("adds the site address to paths and leaves full URLs alone", () => {
    expect(absolute("/shop")).toBe(`${site.url}/shop`);
    expect(absolute("https://example.com/x")).toBe("https://example.com/x");
  });
});

describe("breadcrumbList", () => {
  it("numbers each step and uses the page's own address for the last one", () => {
    const b = breadcrumbList([{ label: "Shop", href: "/shop" }, { label: "Sealed" }], "/shop/sealed");
    expect(b.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Shop", item: `${site.url}/shop` },
      { "@type": "ListItem", position: 2, name: "Sealed", item: `${site.url}/shop/sealed` },
    ]);
  });
});

describe("productItemList", () => {
  it("lists product pages in order, capped", () => {
    const list = productItemList("Sealed", [p({ sku: "S1", name: "Box A", number: undefined }), p({ sku: "S2", name: "Box B", number: undefined })], 1);
    expect(list.numberOfItems).toBe(2);
    expect(list.itemListElement).toHaveLength(1);
    expect(list.itemListElement[0]).toMatchObject({ position: 1, name: "Box A" });
    expect(list.itemListElement[0].url).toContain("/product/");
  });
});

describe("websiteMarkup", () => {
  it("points the search box at the shop search", () => {
    expect(websiteMarkup().potentialAction.target.urlTemplate).toBe(`${site.url}/shop?q={search_term_string}`);
  });
});

describe("lastModified", () => {
  it("uses a real Listed date only", () => {
    expect(lastModified("2026-12-01")).toEqual({ lastModified: "2026-12-01" });
    expect(lastModified(undefined)).toEqual({});
    expect(lastModified("soon")).toEqual({});
    expect(lastModified("2026-13-45")).toEqual({});
  });
});

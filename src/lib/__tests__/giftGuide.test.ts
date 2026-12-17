import { describe, expect, it } from "vitest";
import { giftCopy, giftSeason, giftSections } from "../giftGuide";
import type { Product } from "../catalogue";

const p = (sku: string, price: number | null, over: Partial<Product> = {}): Product => ({
  sku, name: sku, set: "", type: "Pokémon card", condition: "Mint", language: "English", price, images: [], description: "", stockImage: false, ...over,
});

describe("gift guide", () => {
  it("sorts buyable items into budget sections, photos first, skipping coins, unpriced and empty sections", () => {
    const s = giftSections([
      p("P1", 9.99), p("P2", 15, { images: ["https://x/a.jpg"] }), p("P3", 35), p("P4", null),
      p("S1", 120, { type: "Pokémon sealed", condition: "Sealed" }), p("S2", 475, { type: "Pokémon sealed", condition: "Sealed" }),
      p("G1", 300, { condition: "PSA 10" }), p("N1", 10, { type: "Coin" }),
    ]);
    const by = Object.fromEntries(s.map((x) => [x.id, x.items.map((i) => i.sku)]));
    expect(by["stocking-fillers"]).toEqual(["P2", "P1"]);
    expect(by["under-50"]).toEqual(["P3"]);
    expect(by.sealed).toEqual(["S1"]);
    expect(by.graded).toEqual(["S2", "G1"]);
    expect(giftSections([p("P4", null)])).toEqual([]);
  });
});

describe("gift season", () => {
  it("is Christmas from 1 November to 25 December in Sydney, year-round otherwise", () => {
    expect(giftSeason(new Date("2026-10-31T12:00:00Z"))).toBe("year-round");
    expect(giftSeason(new Date("2026-10-31T14:00:00Z"))).toBe("christmas"); // 1 Nov, 1 AM in Sydney
    expect(giftSeason(new Date("2026-12-25T10:00:00Z"))).toBe("christmas");
    expect(giftSeason(new Date("2026-12-25T13:30:00Z"))).toBe("year-round"); // 26 Dec in Sydney
    expect(giftSeason(new Date("2027-03-10T00:00:00Z"))).toBe("year-round");
  });

  it("words the page and the small-gift section for birthdays outside Christmas", () => {
    expect(giftCopy("year-round").heading).toBe("Pokémon gift guide");
    expect(giftCopy("christmas").heading).toBe("Pokémon Christmas gift guide");
    const s = giftSections([p("P1", 9.99), p("S1", 120, { type: "Pokémon sealed", condition: "Sealed" })], "year-round");
    expect(s.map((x) => x.title)).toEqual(["Small gifts under $20", "Something to open on the day"]);
  });
});

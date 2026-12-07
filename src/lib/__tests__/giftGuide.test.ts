import { describe, expect, it } from "vitest";
import { giftSections } from "../giftGuide";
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

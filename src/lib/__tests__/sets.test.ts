import { describe, expect, it } from "vitest";
import type { Product } from "../catalogue";
import { productsInSet, setDirectory, setSlug } from "../sets";

const p = (sku: string, set: string, extra: Partial<Product> = {}): Product => ({
  sku, name: sku, set, type: "Pokémon card", condition: "Mint", language: "English", price: 10, images: [], description: "", stockImage: false, ...extra,
});

describe("sets", () => {
  it("slugs set names", () => {
    expect(setSlug("SV: 151")).toBe("sv-151");
    expect(setSlug("Team Rocket (Japanese)")).toBe("team-rocket-japanese");
  });
  it("lists sets by size, leaves out coins and items with no set, and flags Japanese-only sets", () => {
    const all = [p("A", "SV: 151"), p("B", "SV: 151"), p("C", "Jet Black Geist", { language: "Japanese" }), p("N", "Coins", { type: "Coin" }), p("X", "")];
    expect(setDirectory(all).map((s) => [s.set, s.count, s.japanese])).toEqual([["SV: 151", 2, false], ["Jet Black Geist", 1, true]]);
    expect(productsInSet(all, "sv-151").map((x) => x.sku)).toEqual(["A", "B"]);
  });
});
